const express = require("express")
const Degree = require("../models/Degree")
const router = express.Router()

// Get all degrees
router.get("/", async (req, res) => {
  try {
    const degrees = await Degree.find().sort({ degreeCode: 1 })
    res.json(degrees)
  } catch (error) {
    console.error("Get degrees error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Create new degree
router.post("/", async (req, res) => {
  try {
    const { degreeCode, degreeName, department } = req.body

    const existingDegree = await Degree.findOne({ degreeCode })
    if (existingDegree) {
      return res.status(400).json({ message: "Degree code already exists" })
    }

    const degree = new Degree({
      degreeCode,
      degreeName,
      department,
    })

    await degree.save()
    res.status(201).json(degree)
  } catch (error) {
    console.error("Create degree error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
