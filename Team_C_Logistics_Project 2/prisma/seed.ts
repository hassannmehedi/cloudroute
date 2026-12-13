import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});

async function main(){
  const password=process.env.ADMIN_PASSWORD||"";
  const email=(process.env.ADMIN_EMAIL||"admin@cloudroute.local").toLowerCase();
  if(password.length>=12){
    await prisma.user.upsert({where:{email},update:{},create:{name:process.env.ADMIN_NAME||"CloudRoute Admin",email,passwordHash:await bcrypt.hash(password,12),role:"ADMIN"}});
  }else console.warn("ADMIN_PASSWORD is not set; seed parcel data will be added without a bootstrap account.");
  if(await prisma.parcel.count())return;
  const rows=[
    ["CR-1001","Mina Rahman","Dhanmondi, Dhaka","Driver A","Delivered","Received by customer"],
    ["CR-1002","Rafi Ahmed","Uttara, Dhaka","Driver B","In Transit",""],
    ["CR-1003","Nusrat Jahan","Mirpur, Dhaka","Driver A","Delivered","Handed to reception"],
    ["CR-1004","Tanvir Hasan","Banani, Dhaka","Driver C","Failed","Customer unavailable"],
    ["CR-1005","Sadia Islam","Mohakhali, Dhaka","Driver B","In Transit",""],
    ["CR-1006","Imran Hossain","Gulshan, Dhaka","Driver C","Pending",""]
  ] as const;
  for(const [trackingId,customerName,address,driverName,status,proofNote] of rows){
    const token=randomBytes(24).toString("base64url");
    await prisma.parcel.create({data:{trackingId,customerName,address,driverName,status,proofNote,trackingToken:token}});
    if(status!=="Pending"){
      const eventKey=`seed-${trackingId.toLowerCase()}`;
      await prisma.deliveryEvent.create({data:{eventKey,trackingId,status,proofNote}});
      if(status==="Failed")await prisma.notificationLog.create({data:{eventKey,trackingId,message:`CloudRoute update: parcel ${trackingId} is now Failed. Note: ${proofNote}`}});
    }
  }
}

main().catch(error=>{console.error("CloudRoute seed failed:",error);process.exitCode=1}).finally(async()=>prisma.$disconnect());
