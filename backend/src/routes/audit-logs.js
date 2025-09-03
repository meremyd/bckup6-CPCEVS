const express = require("express")
const AuditLog = require("../models/AuditLog")
const router = express.Router()

// Get all audit logs
router.get("/", async (req, res) => {
  try {
    const { page = 1, limit = 50, action, username, startDate, endDate } = req.query

    // Build filter object
    const filter = {}
    if (action) filter.action = action
    if (username) filter.username = new RegExp(username, "i")
    if (startDate || endDate) {
      filter.timestamp = {}
      if (startDate) filter.timestamp.$gte = new Date(startDate)
      if (endDate) filter.timestamp.$lte = new Date(endDate)
    }

    const logs = await AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const total = await AuditLog.countDocuments(filter)

    res.json(logs) // Return just the logs array for now
  } catch (error) {
    console.error("Get audit logs error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get audit log by ID
router.get("/:id", async (req, res) => {
  try {
    const log = await AuditLog.findById(req.params.id)
    if (!log) {
      return res.status(404).json({ message: "Audit log not found" })
    }
    res.json(log)
  } catch (error) {
    console.error("Get audit log error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
