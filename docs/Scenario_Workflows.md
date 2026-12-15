# CloudRoute scenario workflows

These walkthroughs cover the Customer, Driver, Dispatcher, and Admin views. Customer tracking is public and requires no account. Notifications in this project are simulated records in CloudRoute; the application does not send SMS or email.

## Scenario 1 — Parcel delivery and live tracking

1. As an Admin or Dispatcher, create a shipment or select an existing parcel. Assign a driver and copy its **Customer tracking link** from the shipment or dispatcher board.
2. Open that link in a signed-out or private browser window. The customer sees the parcel status, coarse destination area, delivery history, and notification history without seeing the recipient's name, exact address, email, or phone.
3. As the assigned Driver, open **Driver portal**, select the parcel, opt into location sharing, and start delivery. The customer tracking page updates automatically while open, or when refreshed. Customers can enter the parcel's tracking ID or open its secure link to see an approximate map pin while the parcel is In Transit and the driver's latest location is no more than two minutes old.
4. Mark the parcel delivered with an optional proof note. The customer sees **Delivered**, the latest note, and one simulated notification record. No external message is sent.
5. Use **Retry last update** in the Driver portal to replay the same event key. CloudRoute ignores the duplicate event and does not add a second notification. The dispatcher board reflects the delivered status.

## Edit or cancel a shipment

1. As an Admin or Dispatcher, open **Shipments & manifest** or the **Dispatcher board** and find the parcel.
2. Choose **Edit** to update the recipient, address, driver, email, or phone. Delivered or cancelled shipments are locked from edits.
3. Choose **Cancel** and confirm to cancel a parcel that has not been delivered. CloudRoute records a Cancelled event, clears its live driver location, and shows the cancelled state on the customer tracking page.

## Scenario 2 — Failed delivery and proof capture

1. Start with an **In Transit** parcel. In **Driver portal**, enter a delay or failed-attempt note; a note is required to record a failure.
2. Select **Record failed attempt**. The parcel status becomes **Failed**, and the event stores the proof note and timestamp.
3. Open the no-login customer tracking link. The page highlights **Delivery attempt failed**, shows the latest delivery note, and lists the failed event and its timestamp.
4. In **Dispatcher board**, check **Failed deliveries today** for the parcel and note. In **Analytics & reports**, verify the failed-attempt and proof-record counts and export the daily parcel report if needed.
5. To attempt delivery again, the Driver can select **Retry route**. The status returns to **In Transit**; the earlier failed event and proof remain in the parcel history.

## Scenario 3 — Daily manifest and status progression

1. Prepare a CSV with `trackingId`, `customer` (or `recipient`), and `address` (or `destination`). Optional columns are `driver`, `status`, `email`, and `phone`. New rows may start as `Pending` or `In Transit`.
2. As an Admin or Dispatcher, open **Shipments & daily manifest** and upload the partner file.
3. Check the success message and **Recent partner manifest imports** table. It records partner/file reference, row count, imported/skipped totals, timestamp, and expandable row issues.
4. Confirm imported records appear in **All shipments** and **Dispatcher board**. Duplicate IDs and invalid rows are reported. If a tracking ID already exists, the existing parcel and its status are preserved instead of overwritten.
5. Copy a new parcel's **Customer tracking link** from its shipment row and open it signed out. The customer sees the new parcel as Pending (or its accepted starting status). Progress it through the Driver portal and confirm each later status appears in the customer page and dispatcher board.

## Customer tracking entry points

- Public home and tracking lookup: `/`. Its top navigation links to Overview (`/overview`), Analytics & reports (`/analytics`), Shipments (`/shipments`), Video academy (`/academy`), Dispatcher, Driver, and Staff sign-in. Overview, analytics, and academy are public; reports expose aggregate counts only. Mutating shipment/team and role-specific operations require sign-in.
- Customer location: customers need no account and can enter the tracking ID on the home page or use the secure link. The map shows only a location rounded to approximately 100 m, only during active transit and fresh driver sharing.
- Every shipment receives a token-based share link; shipment rows include a copy-link action.
- New shipments get a unique tracking ID automatically when saved.
- Staff navigation also has a **Customer tracking** link that opens the public tracker in a separate tab.
- The customer page refreshes a visible parcel every 20 seconds and retains its last result if a background refresh temporarily fails.
- Public tracking shows simulated notification history and delivery-event history. It never sends SMS or email in this build.
- Tracking-ID access exposes only a rounded approximate location during active transit; exact coordinates and stale fixes are never returned to customer tracking.
