const express = require("express")
const jwt = require("jsonwebtoken")
const bcrypt = require("bcryptjs")
const User = require("../models/User")
const Voter = require("../models/Voter")
const VoterStatus = require("../models/VoterStatus")
const router = express.Router()

router.post("/pre-register-step1", async (req, res) => {
  try {
    const { schoolId } = req.body

    if (!schoolId) {
      return res.status(400).json({ message: "School ID is required" })
    }

    // Find voter by school ID
    const voter = await Voter.findOne({ schoolId: Number.parseInt(schoolId) }).populate(
      "degreeId",
      "degreeCode degreeName department major",
    )

    if (!voter) {
      return res.status(404).json({ message: "Student not found in voter database" })
    }

    // Check if voter already has a user account
    if (voter.userId) {
      return res.status(400).json({ message: "Student has already completed registration" })
    }

    // Return voter information for step 2
    res.json({
      voter: {
        id: voter._id,
        schoolId: voter.schoolId,
        firstName: voter.firstName,
        middleName: voter.middleName,
        lastName: voter.lastName,
        degree: voter.degreeId,
      },
    })
  } catch (error) {
    console.error("Pre-register step 1 error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

router.post("/pre-register-step2", async (req, res) => {
  try {
    const { voterId, password, confirmPassword } = req.body

    if (!voterId || !password || !confirmPassword) {
      return res.status(400).json({ message: "All fields are required" })
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" })
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters long" })
    }

    // Find the voter
    const voter = await Voter.findById(voterId)
    if (!voter) {
      return res.status(404).json({ message: "Voter not found" })
    }

    // Check if voter already has a user account
    if (voter.userId) {
      return res.status(400).json({ message: "Student has already completed registration" })
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12)

    // Create user account
    const user = new User({
      username: voter.schoolId.toString(),
      passwordHash,
      userType: "voter",
      isActive: true,
    })

    await user.save()

    voter.userId = user._id
    voter.password = passwordHash
    await voter.save()

    // Update or create voter status with password expiration
    let voterStatus = await VoterStatus.findOne({ voterId: voter._id })
    if (!voterStatus) {
      voterStatus = new VoterStatus({
        voterId: voter._id,
        schoolId: voter.schoolId,
        firstName: voter.firstName,
        middleName: voter.middleName,
        lastName: voter.lastName,
        degreeCode: voter.degreeId.degreeCode || "N/A",
        voterDepartment: voter.degreeId.department || "N/A",
        isRegistered: true,
      })
    }

    voterStatus.setPasswordExpiration()
    await voterStatus.save()

    res.json({ message: "Registration completed successfully" })
  } catch (error) {
    console.error("Pre-register step 2 error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

router.post("/voter-login", async (req, res) => {
  try {
    const { userId, password } = req.body

    if (!userId || !password) {
      return res.status(400).json({ message: "User ID and password are required" })
    }

    // Find user by username (school ID)
    const user = await User.findOne({ username: userId.trim(), userType: "voter", isActive: true })

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" })
    }

    // Find associated voter
    const voter = await Voter.findOne({ userId: user._id }).populate("degreeId")
    if (!voter) {
      return res.status(401).json({ message: "Voter profile not found" })
    }

    // Check password expiration
    const voterStatus = await VoterStatus.findOne({ voterId: voter._id })
    if (voterStatus && voterStatus.isPasswordExpired()) {
      return res.status(401).json({ message: "Password has expired. Please contact administrator." })
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.passwordHash)
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" })
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        voterId: voter._id,
        userType: user.userType,
        username: user.username,
        schoolId: voter.schoolId,
      },
      process.env.JWT_SECRET || "your-secret-key",
      { expiresIn: "24h" },
    )

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        userType: user.userType,
        voterId: voter._id,
        schoolId: voter.schoolId,
        firstName: voter.firstName,
        lastName: voter.lastName,
      },
      redirectTo: "/voter/dashboard",
    })
  } catch (error) {
    console.error("Voter login error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Admin/Staff Login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body
    console.log("🔑 Login attempt for username:", username)
    console.log("🔑 Password provided:", password ? "Yes" : "No")

    if (!username || !password) {
      return res.status(400).json({ message: "Username and password are required" })
    }

    // Find user
    const user = await User.findOne({ username: username.trim(), isActive: true })

    if (!user) {
      console.log("❌ User not found:", username)
      // Check if user exists but is inactive
      const inactiveUser = await User.findOne({ username: username.trim() })
      if (inactiveUser) {
        console.log("❌ User exists but is inactive")
        return res.status(401).json({ message: "Account is inactive" })
      }
      return res.status(401).json({ message: "Invalid credentials" })
    }

    console.log("✅ User found:", user.username, "Type:", user.userType)
    console.log("🔐 Stored password hash:", user.passwordHash)

    // Compare password using bcrypt directly
    const isMatch = await bcrypt.compare(password, user.passwordHash)
    console.log("🔐 Password comparison result:", isMatch)

    if (!isMatch) {
      console.log("❌ Password mismatch for user:", username)
      return res.status(401).json({ message: "Invalid credentials" })
    }

    console.log("✅ Password match successful for user:", username)

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        userType: user.userType,
        username: user.username,
      },
      process.env.JWT_SECRET || "your-secret-key",
      { expiresIn: "24h" },
    )

    console.log("✅ Login successful for user:", username)

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        userType: user.userType,
      },
    })
  } catch (error) {
    console.error("❌ Login error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
