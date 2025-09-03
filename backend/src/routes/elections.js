const express = require("express")
const Election = require("../models/Election")
const Candidate = require("../models/Candidate")
const Position = require("../models/Position")
const Partylist = require("../models/Partylist")
const router = express.Router()

// Get all elections
router.get("/", async (req, res) => {
  try {
    const elections = await Election.find().populate("createdBy", "username").sort({ createdAt: -1 })
    res.json(elections)
  } catch (error) {
    console.error("Get elections error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Create new election
router.post("/", async (req, res) => {
  try {
    const {
      electionId,
      electionYear,
      title,
      electionType,
      department,
      status,
      electionDate,
      ballotOpenTime,
      ballotCloseTime,
    } = req.body

    // Check if election ID already exists
    const existingElection = await Election.findOne({ electionId })
    if (existingElection) {
      return res.status(400).json({ message: "Election ID already exists" })
    }

    const election = new Election({
      electionId,
      electionYear,
      title,
      electionType,
      department,
      status,
      electionDate,
      ballotOpenTime,
      ballotCloseTime,
      createdBy: req.user?.userId || req.body.createdBy,
    })

    await election.save()
    await election.populate("createdBy", "username")

    res.status(201).json(election)
  } catch (error) {
    console.error("Create election error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get election by ID
router.get("/:id", async (req, res) => {
  try {
    const election = await Election.findById(req.params.id).populate("createdBy", "username")
    if (!election) {
      return res.status(404).json({ message: "Election not found" })
    }
    res.json(election)
  } catch (error) {
    console.error("Get election error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Update election
router.put("/:id", async (req, res) => {
  try {
    const election = await Election.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate("createdBy", "username")

    if (!election) {
      return res.status(404).json({ message: "Election not found" })
    }

    res.json(election)
  } catch (error) {
    console.error("Update election error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Delete election
router.delete("/:id", async (req, res) => {
  try {
    const election = await Election.findByIdAndDelete(req.params.id)
    if (!election) {
      return res.status(404).json({ message: "Election not found" })
    }

    // Also delete related candidates, positions, partylists
    await Candidate.deleteMany({ electionId: req.params.id })
    await Position.deleteMany({ electionId: req.params.id })
    await Partylist.deleteMany({ electionId: req.params.id })

    res.json({ message: "Election deleted successfully" })
  } catch (error) {
    console.error("Delete election error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
