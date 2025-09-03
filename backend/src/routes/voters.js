const express = require("express")
const Voter = require("../models/Voter")
const VoterStatus = require("../models/VoterStatus")
const Degree = require("../models/Degree")
const router = express.Router()

router.get("/lookup/:schoolId", async (req, res) => {
  try {
    const { schoolId } = req.params

    const voter = await Voter.findOne({
      $or: [{ schoolId: schoolId }, { schoolId: Number.parseInt(schoolId) }],
    }).populate("degreeId", "degreeCode degreeName department major")

    if (!voter) {
      return res.status(404).json({ message: "Student not found in voter database" })
    }

    // Check if voter already has a user account (already registered)
    if (voter.userId) {
      return res.status(400).json({ message: "Student has already completed registration" })
    }

    res.json({
      schoolId: voter.schoolId,
      firstName: voter.firstName,
      middleName: voter.middleName,
      lastName: voter.lastName,
      degree: voter.degreeId,
    })
  } catch (error) {
    console.error("Lookup voter error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Get all voters with status
router.get("/", async (req, res) => {
  try {
    // FIXED: Include 'major' field in the populate
    const voters = await Voter.find()
      .populate("degreeId", "degreeCode degreeName department major")
      .sort({ createdAt: -1 })

    const votersWithStatus = await Promise.all(
      voters.map(async (voter) => {
        const status = await VoterStatus.findOne({ voterId: voter._id })
        return {
          ...voter.toObject(),
          status: status || null,
        }
      }),
    )

    res.json(votersWithStatus)
  } catch (error) {
    console.error("Get voters error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

module.exports = router
