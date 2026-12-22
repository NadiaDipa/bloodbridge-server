const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const { BLOOD_GROUPS } = require("../utils/constants");
const { isValidEmail } = require("../utils/validators");

const seedAdmin = async () => {
  const name = (process.env.ADMIN_NAME || "").trim();
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const bloodGroup = (process.env.ADMIN_BLOOD_GROUP || "O+").trim();
  const district = (process.env.ADMIN_DISTRICT || "Dhaka").trim();
  const upazila = (process.env.ADMIN_UPAZILA || "Dhanmondi").trim();

  if (!name || !email || !password) {
    throw new Error(
      "Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set."
    );
  }
  if (!isValidEmail(email)) {
    throw new Error("ADMIN_EMAIL is not a valid email address.");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters long.");
  }
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    throw new Error(`ADMIN_BLOOD_GROUP must be one of: ${BLOOD_GROUPS.join(", ")}`);
  }

  await connectDB();

  const existing = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = "admin";
    existing.status = "active";
    existing.bloodGroup = bloodGroup;
    existing.district = district;
    existing.upazila = upazila;
    await existing.save();
    console.log(`Admin account updated for ${email}.`);
  } else {
    await User.create({
      name,
      email,
      passwordHash,
      bloodGroup,
      district,
      upazila,
      role: "admin",
      status: "active",
    });
    console.log(`Admin account created for ${email}.`);
  }

  await mongoose.disconnect();
};

seedAdmin().catch(async (err) => {
  console.error("Failed to seed admin account:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
