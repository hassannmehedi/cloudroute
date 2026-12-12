(() => {
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const request = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  const overview = $('overview');
  const overviewHead = overview?.querySelector('.pagehead');
  const accessCard = document.createElement('div');
  accessCard.className = 'card';
  accessCard.style.marginBottom = '16px';
  accessCard.innerHTML = `
    <div class="cardtitle">Secure dispatcher access</div>
    <div class="cardhint">Sign in to manage parcels, view failed-delivery proof and see shared driver GPS. Drivers use their own token for assigned stops; customer tracking remains no-login.</div>
    <div class="geo-controls" style="margin-top:12px">
      <div class="field" style="flex:1;min-width:220px;margin:0"><label for="adminAccessPassword">ADMIN PASSWORD</label><input id="adminAccessPassword" type="password" autocomplete="current-password" placeholder="Enter admin password"></div>
      <button class="btn primary" id="adminSignIn">Sign in</button>
      <button class="btn" id="adminSignOut" hidden>Sign out</button>
    </div>
    <div class="notice" id="adminAccessStatus" role="status" style="margin-top:12px">Checking admin access…</div>`;
  if (overviewHead) overviewHead.after(accessCard);

  const sharedCard = document.createElement('div');
  sharedCard.className = 'card';
  sharedCard.style.marginTop = '16px';
  sharedCard.innerHTML = `
    <div class="cardtitle">Dispatcher live locations</div>
    <div class="cardhint">Admin-only map · location fixes expire from this view after two minutes without an update.</div>
    <div class="mapbox"><div class="location-empty" id="sharedLocationEmpty"><strong>Admin sign-in required</strong><span>Sign in above to view active, consented driver locations.</span></div><iframe class="location-map" id="sharedLocationMap" title="Shared driver locations map" hidden loading="lazy"></iframe></div>
    <div id="sharedLocationRows" style="margin-top:12px"></div>`;
  const dispatch = $('dispatch');
  if (dispatch) dispatch.append(sharedCard);

  const dailyCard = $('dailyProof')?.closest('.card');
  const failuresCard = document.createElement('div');
  failuresCard.className = 'card';
  failuresCard.style.marginTop = '16px';
  failuresCard.innerHTML = `
    <div class="cardtitle">Failed-delivery proof · admin only</div>
    <div class="cardhint" id="adminFailuresMessage">Sign in from Overview to view today's failed attempts and notes.</div>
    <div id="adminFailuresRows"></div>`;
  if (dailyCard) dailyCard.after(failuresCard);

  const driverSelect = $('driverSelect');
  const geoControls = $('startGeoButton')?.closest('.geo-controls');
  if (geoControls) {
    const tokenField = document.createElement('div');
    tokenField.className = 'field';
    tokenField.style.cssText = 'flex:1;min-width:220px;margin:0 0 12px';
    tokenField.innerHTML = '<label for="driverLocationToken">DRIVER GPS TOKEN</label><input id="driverLocationToken" type="password" autocomplete="off" placeholder="Provided by your dispatcher">';
    geoControls.before(tokenField);
    const trackingField = document.createElement('div');
    trackingField.className = 'field';
    trackingField.style.cssText = 'flex:1;min-width:220px;margin:0 0 12px';
    trackingField.innerHTML = '<label for="activeTrackingId">ACTIVE TRACKING ID</label><input id="activeTrackingId" type="text" autocomplete="off" maxlength="100" placeholder="For example, CR-1002">';
    geoControls.before(trackingField);
  }

  const overviewHint = $('overviewLocationMap')?.closest('.card')?.querySelector('.cardhint');
  if (overviewHint) overviewHint.textContent = 'Local GPS preview for this browser. Signed-in admins can view shared locations on the Dispatcher Board.';
  const overviewFootnoteText = overview?.querySelector('.footnote');
  if (overviewFootnoteText) overviewFootnoteText.textContent = 'Location sharing is opt-in. Driver coordinates are visible only to signed-in admins; inactive fixes are removed after 15 minutes. OpenStreetMap receives map-area coordinates to load map tiles.';
  const driverPrivacy = document.querySelector('#driver .geo-privacy');
  if (driverPrivacy) driverPrivacy.textContent = 'Sharing sends your precise location to CloudRoute while enabled. Enter the private token assigned to your driver account; only signed-in admins can view the shared location. Stop sharing to remove it immediately. OpenStreetMap receives the map area to load its tiles. HTTPS and browser location permission are required.';

  let latestAdminSession = { configured: false, authenticated: false };
  let sharedMapUrl = '';
  let shareEnabled = false;
  let lastSentPosition = null;
  let lastSentAt = 0;
  let lastAttemptAt = 0;
  let sendingLocation = false;
  let sendingLocationPromise = null;
  let activeShareToken = '';
  let locationCleanupPending = false;
  let deletingLocation = false;
  let startingLocation = false;
  let locationPollTimer = null;
  let pollingLocation = false;
  let locationErrorShown = false;
  const originalRenderLiveLocation = window.renderLiveLocation;
  const originalStartLiveLocation = window.startLiveLocation;
  const originalStopLiveLocation = window.stopLiveLocation;
  const originalLoad = window.load;
  let lastDriverEvent = null;

  function setAdminStatus(message, isError = false) {
    const status = $('adminAccessStatus');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('failed', isError);
  }

  function renderSharedLocations(locations) {
    const rows = $('sharedLocationRows');
    const empty = $('sharedLocationEmpty');
    const map = $('sharedLocationMap');
    if (!rows || !empty || !map) return;
    if (!locations.length) {
      map.hidden = true;
      map.removeAttribute('src');
      sharedMapUrl = '';
      empty.hidden = false;
      empty.innerHTML = '<strong>No active driver locations</strong><span>Drivers must opt in and share an in-transit stop to appear here.</span>';
      rows.innerHTML = '';
      return;
    }
    const newest = locations[0];
    const lat = Number(newest.latitude);
    const lon = Number(newest.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const pad = 0.012;
      const bounds = [lon - pad, lat - pad, lon + pad, lat + pad].map(value => value.toFixed(6)).join(',');
      const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bounds}&layer=mapnik&marker=${lat}%2C${lon}`;
      if (url !== sharedMapUrl) {
        map.src = url;
        sharedMapUrl = url;
      }
      map.hidden = false;
      empty.hidden = true;
    }
    rows.innerHTML = locations.map(location => {
      const latitude = Number(location.latitude);
      const longitude = Number(location.longitude);
      const mapLink = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(latitude)}&mlon=${encodeURIComponent(longitude)}#map=16/${encodeURIComponent(latitude)}/${encodeURIComponent(longitude)}`;
      const updated = location.updatedAt ? new Date(location.updatedAt).toLocaleTimeString() : 'Unknown';
      return `<div class="activity"><span class="activitydot"></span><div><b>${escapeHtml(location.driver)} · ${escapeHtml(location.trackingId)}</b><p>${latitude.toFixed(6)}, ${longitude.toFixed(6)} · Updated ${escapeHtml(updated)} · ±${Math.round(Number(location.accuracy) || 0)} m · <a href="${mapLink}" target="_blank" rel="noopener noreferrer">Open map ↗</a></p></div></div>`;
    }).join('');
  }

  function renderFailedAttempts(events) {
    const rows = $('adminFailuresRows');
    const message = $('adminFailuresMessage');
    if (!rows || !message) return;
    message.textContent = `${events.length} failed attempt(s) recorded today. Details are visible only while signed in.`;
    rows.innerHTML = events.length ? events.map(event => `
      <div class="activity"><span class="activitydot"></span><div>
        <b>${escapeHtml(event.trackingId)}</b>
        <p>${escapeHtml(event.proof || 'No proof or delay note was recorded.')}</p>
        <p>${event.at ? escapeHtml(new Date(event.at).toLocaleString()) : 'Time unavailable'}</p>
      </div></div>`).join('') : '<div class="empty">No failed delivery attempts recorded today.</div>';
  }

  async function refreshAdminView() {
    try {
      const hadAdminSession = latestAdminSession.authenticated;
      latestAdminSession = await request('/api/admin/session');
      if (hadAdminSession && !latestAdminSession.authenticated) {
        lastDriverEvent = null;
        $('retryEventButton').disabled = true;
        $('proofNote').value = '';
        await originalLoad?.();
      }
      $('adminAccessPassword').disabled = !latestAdminSession.configured;
      $('adminSignIn').disabled = !latestAdminSession.configured || latestAdminSession.authenticated;
      $('adminSignOut').hidden = !latestAdminSession.authenticated;
      if (!latestAdminSession.configured) {
        setAdminStatus('Admin access is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in the service environment.', true);
        renderSharedLocations([]);
        $('sharedLocationEmpty').innerHTML = '<strong>Admin access is not configured</strong><span>Add the required admin environment secrets, then sign in.</span>';
        $('adminFailuresMessage').textContent = 'Admin access is not configured on this service.';
        $('adminFailuresRows').innerHTML = '';
        return;
      }
      if (!latestAdminSession.authenticated) {
        setAdminStatus('Sign in to access dispatcher-only proof and live locations.');
        renderSharedLocations([]);
        $('sharedLocationEmpty').innerHTML = '<strong>Admin sign-in required</strong><span>Sign in above to view active, consented driver locations.</span>';
        $('adminFailuresMessage').textContent = 'Sign in from Overview to view today’s failed attempts and proof notes.';
        $('adminFailuresRows').innerHTML = '';
        return;
      }
      setAdminStatus('Signed in · admin-only report and driver locations are unlocked.');
      const [locations, failures] = await Promise.all([
        request('/api/admin/driver-locations'),
        request('/api/admin/reports/daily/failed-attempts')
      ]);
      renderSharedLocations(locations);
      renderFailedAttempts(failures);
    } catch (error) {
      setAdminStatus(`Admin data unavailable: ${error.message}`, true);
      $('adminFailuresMessage').textContent = `Failed to load report details: ${error.message}`;
      renderSharedLocations([]);
      $('sharedLocationEmpty').innerHTML = `<strong>Live locations unavailable</strong><span>${escapeHtml(error.message)}</span>`;
    }
  }

  $('adminSignIn')?.addEventListener('click', async () => {
    const password = $('adminAccessPassword').value;
    if (!password) return setAdminStatus('Enter the admin password to sign in.', true);
    $('adminSignIn').disabled = true;
    try {
      await request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) });
      $('adminAccessPassword').value = '';
      await refreshAdminView();
      if (latestAdminSession.authenticated) await originalLoad?.();
    } catch (error) {
      setAdminStatus(error.message, true);
      $('adminSignIn').disabled = !latestAdminSession.configured;
    }
  });
  $('adminAccessPassword')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') $('adminSignIn').click();
  });
  $('adminSignOut')?.addEventListener('click', async () => {
    try {
      await request('/api/admin/logout', { method: 'POST' });
      window.location.reload();
    } catch (error) {
      setAdminStatus(`Could not sign out: ${error.message}`, true);
    }
  });

  function driverToken() {
    return $('driverLocationToken')?.value.trim() || '';
  }

  function activeTrackingId() {
    return $('activeTrackingId')?.value.trim() || '';
  }

  function selectedStop() {
    const trackingId = activeTrackingId();
    const select = $('driverSelect');
    const option = select?.selectedOptions?.[0];
    if (!option?.value) return null;
    const status = option.textContent.match(/\(([^()]*)\)\s*$/)?.[1] || '';
    if (trackingId && trackingId.toUpperCase() !== option.value.toUpperCase()) {
      return { trackingId, status: '', driver: '' };
    }
    return { trackingId: option.value, status, driver: '' };
  }

  async function loadDriverStops() {
    const token = driverToken();
    if (!token) throw new Error('Enter the private driver GPS token first');
    const previous = $('driverSelect').value;
    const stops = await request('/api/driver/parcels', {
      headers: { Authorization: `Bearer ${token}` }
    });
    $('driverSelect').innerHTML = stops.map(stop =>
      `<option value="${escapeHtml(stop.trackingId)}">${escapeHtml(stop.trackingId)} — ${escapeHtml(stop.customer)} (${escapeHtml(stop.status)})</option>`
    ).join('') || '<option value="">No parcels assigned to this driver</option>';
    if (stops.some(stop => stop.trackingId === previous)) $('driverSelect').value = previous;
    if (!activeTrackingId() && stops.length) {
      const firstInTransit = stops.find(stop => stop.status === 'In Transit') || stops[0];
      if (firstInTransit) $('activeTrackingId').value = firstInTransit.trackingId;
    }
    return stops;
  }

  $('driverLocationToken')?.addEventListener('change', () => {
    loadDriverStops().catch(error => window.toast?.(`Could not load driver stops: ${error.message}`));
  });

  $('driverSelect')?.addEventListener('change', () => {
    if ($('driverSelect').value) $('activeTrackingId').value = $('driverSelect').value;
  });

  window.updateDriver = async status => {
    const trackingId = $('driverSelect').value;
    if (!trackingId) return window.toast?.('No parcel selected.');
    const payload = { status, proof: $('proofNote').value.trim(), eventKey: crypto.randomUUID() };
    lastDriverEvent = { trackingId, payload };
    $('retryEventButton').disabled = false;
    try {
      const headers = driverToken() ? { Authorization: `Bearer ${driverToken()}` } : {};
      const result = await request(`/api/parcels/${encodeURIComponent(trackingId)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload)
      });
      window.toast?.(result.duplicateEvent ? 'Duplicate event ignored.' : 'Status saved; the event was recorded.');
      if (status !== 'In Transit' && shareEnabled) window.stopLiveLocation();
      if (latestAdminSession.authenticated) await originalLoad?.();
      else await loadDriverStops();
    } catch (error) {
      window.toast?.(error.message);
    }
  };

  window.retryLastDriverEvent = async () => {
    if (!lastDriverEvent) return window.toast?.('Update a parcel first; the last event key is kept only in this browser session.');
    try {
      const headers = driverToken() ? { Authorization: `Bearer ${driverToken()}` } : {};
      const result = await request(`/api/parcels/${encodeURIComponent(lastDriverEvent.trackingId)}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(lastDriverEvent.payload)
      });
      window.toast?.(result.duplicateEvent ? 'Retry safely ignored. No second notification was recorded.' : 'Event accepted.');
      if (latestAdminSession.authenticated) await originalLoad?.();
      else await loadDriverStops();
    } catch (error) {
      window.toast?.(error.message);
    }
  };

  async function sendLocation(position) {
    if (!shareEnabled || sendingLocation) return;
    const now = Date.now();
    const { latitude, longitude, accuracy } = position.coords;
    const moved = !lastSentPosition || Math.hypot(
      (latitude - lastSentPosition.latitude) * 111320,
      (longitude - lastSentPosition.longitude) * 111320 * Math.cos(latitude * Math.PI / 180)
    ) > 25;
    if (lastAttemptAt && now - lastAttemptAt < 15000) return;
    if (!moved && now - lastSentAt < 15000) return;
    const stop = selectedStop();
    if (!stop) return;
    if (!stop.trackingId) return window.toast?.('Enter the active tracking ID before sharing.');
    lastAttemptAt = now;
    sendingLocation = true;
    sendingLocationPromise = (async () => {
      try {
        if (!shareEnabled) return;
        if (!stop.status) {
          const stops = await loadDriverStops();
          if (!shareEnabled) return;
          const match = stops.find(parcel => parcel.trackingId.toUpperCase() === stop.trackingId.toUpperCase());
          if (!match || match.status !== 'In Transit') {
            window.stopLiveLocation();
            window.toast?.('The active tracking ID must belong to this driver and be In Transit.');
            return;
          }
        } else if (stop.status !== 'In Transit') {
          window.stopLiveLocation();
          window.toast?.('Select an in-transit parcel before sharing location.');
          return;
        }
        if (!shareEnabled) return;
        await request('/api/driver/location', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeShareToken}` },
          body: JSON.stringify({ trackingId: stop.trackingId, latitude, longitude, accuracy })
        });
        if (!shareEnabled) return;
        lastSentPosition = { latitude, longitude };
        lastSentAt = Date.now();
        $('geoStatus').textContent = 'Live GPS · shared securely';
        $('geoStatus').className = 'status transit';
        locationErrorShown = false;
      } catch (error) {
        if (error.message === 'Select an in-transit parcel assigned to this driver') {
          window.stopLiveLocation();
          return;
        }
        if (shareEnabled) {
          $('geoStatus').textContent = 'Location sharing unavailable';
          $('geoStatus').className = 'status failed';
          if (!locationErrorShown) {
            window.toast?.(`GPS sharing failed: ${error.message}`);
            locationErrorShown = true;
          }
        }
      }
    })();
    try {
      await sendingLocationPromise;
    } finally {
      sendingLocation = false;
      sendingLocationPromise = null;
    }
  }

  if (originalRenderLiveLocation) {
    window.renderLiveLocation = position => {
      originalRenderLiveLocation(position);
      void sendLocation(position);
    };
  }

  function refreshDriverLocation() {
    if (!shareEnabled || pollingLocation) return;
    pollingLocation = true;
    navigator.geolocation.getCurrentPosition(position => {
      pollingLocation = false;
      if (shareEnabled) window.renderLiveLocation(position);
    }, error => {
      pollingLocation = false;
      if (error.code === 1 && shareEnabled) {
        window.stopLiveLocation();
        return;
      }
      $('startGeoButton').disabled = true;
      $('stopGeoButton').disabled = false;
      $('geoStatus').textContent = 'GPS update unavailable';
      $('geoStatus').className = 'status failed';
      if (!locationErrorShown) {
        const messages = { 1: 'Location permission was denied.', 2: 'The device could not determine its location.', 3: 'Location request timed out.' };
        window.toast?.(messages[error.code] || 'Unable to refresh device location.');
        locationErrorShown = true;
      }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }

  if (originalStartLiveLocation) {
    window.startLiveLocation = async () => {
      if (startingLocation || shareEnabled) return;
      startingLocation = true;
      try {
        if (locationCleanupPending) return window.toast?.('Finish removing the previous shared location before starting again.');
        if (!navigator.geolocation) return window.toast?.('Live location requires a supported browser and HTTPS.');
        const token = driverToken();
        if (!token) return window.toast?.('Enter the private driver GPS token before sharing.');
        let stops;
        try {
          const config = await request('/api/driver/location/config');
          if (!config.configured) return window.toast?.('Driver GPS sharing is not configured on this service.');
          stops = await loadDriverStops();
        } catch (error) {
          return window.toast?.(`Could not check GPS sharing setup: ${error.message}`);
        }
        if (!activeTrackingId()) return window.toast?.('Enter the active tracking ID for the parcel you are delivering.');
        const matchedStop = stops.find(parcel =>
          parcel.trackingId.toUpperCase() === activeTrackingId().toUpperCase()
        );
        if (!matchedStop || matchedStop.status !== 'In Transit') {
          return window.toast?.('The active tracking ID must belong to this driver and be In Transit.');
        }
        activeShareToken = token;
        shareEnabled = true;
        lastSentPosition = null;
        lastSentAt = 0;
        lastAttemptAt = 0;
        locationErrorShown = false;
        originalStartLiveLocation();
        locationPollTimer = setInterval(refreshDriverLocation, 15000);
      } finally {
        startingLocation = false;
      }
    };
  }

  if (originalStopLiveLocation) {
    window.stopLiveLocation = () => {
      const wasSharing = shareEnabled;
      shareEnabled = false;
      if (locationPollTimer !== null) clearInterval(locationPollTimer);
      locationPollTimer = null;
      originalStopLiveLocation();
      if (!wasSharing && !locationCleanupPending) return;
      if (deletingLocation) return;
      locationCleanupPending = true;
      deletingLocation = true;
      void (async () => {
        if (sendingLocationPromise) await sendingLocationPromise;
        await request('/api/driver/location', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${activeShareToken || driverToken()}` }
        });
        locationCleanupPending = false;
        activeShareToken = '';
        window.toast?.('Live location sharing stopped and removed.');
      })().catch(error => {
        $('startGeoButton').disabled = true;
        $('stopGeoButton').disabled = false;
        $('geoStatus').textContent = 'Could not remove shared location';
        $('geoStatus').className = 'status failed';
        window.toast?.(`Could not remove shared location: ${error.message}. Try Stop sharing again.`);
      }).finally(() => {
        deletingLocation = false;
      });
    };
  }

  const notificationMode = $('notificationMode');
  if (notificationMode && driverSelect) {
    const configStatus = document.createElement('span');
    configStatus.className = 'muted';
    configStatus.style.fontSize = '11px';
    $('startGeoButton')?.after(configStatus);
    request('/api/driver/location/config')
      .then(config => { configStatus.textContent = config.configured ? 'Driver GPS sharing is ready.' : 'Driver GPS sharing needs dispatcher setup.'; })
      .catch(error => { configStatus.textContent = `GPS sharing setup unavailable: ${error.message}`; });
  }

  if (originalLoad) {
    window.load = async () => {
      if (!latestAdminSession.authenticated) {
        await refreshAdminView();
        return;
      }
      await originalLoad();
    };
  }

  refreshAdminView();
  setInterval(refreshAdminView, 10000);
})();
