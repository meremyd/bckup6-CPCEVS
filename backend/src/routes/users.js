const express = require("express")
const User = require("../models/User")
const AuditLog = require("../models/AuditLog")
const router = express.Router()

// Get all users
router.get("/", async (req, res) => {
  try {
    const users = await User.find({}, "-passwordHash").sort({ createdAt: -1 })
    res.json(users)
  } catch (error) {
    console.error("Get users error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get user by ID
router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id, "-passwordHash")
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }
    res.json(user)
  } catch (error) {
    console.error("Get user error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Create new user
router.post("/", async (req, res) => {
  try {
    const { username, userType, password, isActive } = req.body

    // Check if username already exists
    const existingUser = await User.findOne({ username })
    if (existingUser) {
      return res.status(400).json({ message: "Username already exists" })
    }

    const user = new User({
      username,
      userType,
      passwordHash: password, // Will be hashed by pre-save middleware
      isActive: isActive !== undefined ? isActive : true,
    })

    await user.save()

    // Log the action
    await AuditLog.create({
      action: "CREATE_USER",
      username: req.user?.username || "system",
      details: `Created new user: ${username} (${userType})`,
      ipAddress: req.ip,
    })

    // Return user without password
    const userResponse = user.toObject()
    delete userResponse.passwordHash
    res.status(201).json(userResponse)
  } catch (error) {
    console.error("Create user error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Update user
router.put("/:id", async (req, res) => {
  try {
    const { username, userType, password, isActive } = req.body

    // Check if username already exists (excluding current user)
    const existingUser = await User.findOne({
      username,
      _id: { $ne: req.params.id },
    })
    if (existingUser) {
      return res.status(400).json({ message: "Username already exists" })
    }

    const updateData = {
      username,
      userType,
      isActive,
    }

    // Only update password if provided
    if (password) {
      updateData.passwordHash = password // Will be hashed by pre-save middleware
    }

    const user = await User.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    }).select("-passwordHash")

    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    // Log the action
    await AuditLog.create({
      action: "UPDATE_USER",
      username: req.user?.username || "system",
      details: `Updated user: ${username} (${userType})`,
      ipAddress: req.ip,
    })

    res.json(user)
  } catch (error) {
    console.error("Update user error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Delete user
router.delete("/:id", async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    // Log the action
    await AuditLog.create({
      action: "DELETE_USER",
      username: req.user?.username || "system",
      details: `Deleted user: ${user.username} (${user.userType})`,
      ipAddress: req.ip,
    })

    res.json({ message: "User deleted successfully" })
  } catch (error) {
    console.error("Delete user error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
