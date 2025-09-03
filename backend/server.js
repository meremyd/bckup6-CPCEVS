const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
const helmet = require("helmet")
const morgan = require("morgan")
const rateLimit = require("express-rate-limit")
require("dotenv").config()

const app = express()

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
})

// Middleware
app.use(helmet())
app.use(morgan("combined"))
app.use(limiter)
app.use(
  cors({
    origin: process.env.NODE_ENV === "production" ? ["https://your-frontend-domain.com"] : ["http://localhost:3000"],
    credentials: true,
  }),
)
app.use(express.json({ limit: "10mb" }))
app.use(express.urlencoded({ extended: true, limit: "10mb" }))

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "E-Voting Backend is running",
    timestamp: new Date().toISOString(),
  })
})

// Database connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB")
  })
  .catch((error) => {
    console.error("❌ MongoDB connection error:", error)
    process.exit(1)
  })

// Routes
app.use("/api/auth", require("./src/routes/auth"))
app.use("/api/users", require("./src/routes/users"))
app.use("/api/voters", require("./src/routes/voters"))
app.use("/api/degrees", require("./src/routes/degrees"))
app.use("/api/audit-logs", require("./src/routes/audit-logs"))
app.use("/api/elections", require("./src/routes/elections"))

// Dashboard routes
app.get("/api/dashboard/admin/dashboard", async (req, res) => {
  try {
    const Voter = require("./src/models/Voter")
    const User = require("./src/models/User")
    const AuditLog = require("./src/models/AuditLog")

    const totalVoters = await Voter.countDocuments()
    const registeredVoters = await Voter.countDocuments({ userId: { $ne: null } })
    const systemUsers = await User.countDocuments()
    const auditLogs = await AuditLog.countDocuments()

    res.json({
      totalVoters,
      registeredVoters,
      systemUsers,
      auditLogs,
    })
  } catch (error) {
    console.error("Admin dashboard error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Election Committee Dashboard
app.get("/api/dashboard/committee/dashboard", async (req, res) => {
  try {
    const Voter = require("./src/models/Voter")
    const Election = require("./src/models/Election")
    const Candidate = require("./src/models/Candidate")
    const Position = require("./src/models/Position")
    const Partylist = require("./src/models/Partylist")
    const Degree = require("./src/models/Degree")

    const totalVoters = await Voter.countDocuments()
    const registeredVoters = await Voter.countDocuments({ userId: { $ne: null } })
    const activeElections = await Election.countDocuments({ status: "active" })
    const totalCandidates = await Candidate.countDocuments()
    const totalPositions = await Position.countDocuments()
    const totalPartylists = await Partylist.countDocuments()

    // Get voter stats by degree
    const degrees = await Degree.find()
    const voterStats = {}

    for (const degree of degrees) {
      const totalCount = await Voter.countDocuments({ degreeId: degree._id })
      const registeredCount = await Voter.countDocuments({
        degreeId: degree._id,
        userId: { $ne: null },
      })

      const key = degree.major ? `${degree.degreeCode}-${degree.major}` : degree.degreeCode
      voterStats[key] = {
        total: totalCount,
        registered: registeredCount,
        degreeName: degree.degreeName,
      }
    }

    res.json({
      totalVoters,
      registeredVoters,
      activeElections,
      totalCandidates,
      totalPositions,
      totalPartylists,
      voterStats,
    })
  } catch (error) {
    console.error("Committee dashboard error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// SSG Dashboard
app.get("/api/dashboard/ssg/dashboard", async (req, res) => {
  try {
    const Voter = require("./src/models/Voter")
    const Election = require("./src/models/Election")
    const Ballot = require("./src/models/Ballot")
    const Vote = require("./src/models/Vote")
    const Degree = require("./src/models/Degree")

    const totalVoters = await Voter.countDocuments()
    const registeredVoters = await Voter.countDocuments({ userId: { $ne: null } })
    const totalVotes = await Vote.countDocuments()
    const votersWhoVoted = await Ballot.countDocuments({ isSubmitted: true })
    const votersWhoDidntVote = registeredVoters - votersWhoVoted
    const voterTurnout = registeredVoters > 0 ? Math.round((votersWhoVoted / registeredVoters) * 100) : 0

    // Get voter stats by degree
    const degrees = await Degree.find()
    const voterStats = {}

    for (const degree of degrees) {
      const totalCount = await Voter.countDocuments({ degreeId: degree._id })
      const registeredCount = await Voter.countDocuments({
        degreeId: degree._id,
        userId: { $ne: null },
      })

      const key = degree.major ? `${degree.degreeCode}-${degree.major}` : degree.degreeCode
      voterStats[key] = {
        total: totalCount,
        registered: registeredCount,
        degreeName: degree.degreeName,
      }
    }

    res.json({
      totalVoters,
      registeredVoters,
      totalVotes,
      votersWhoVoted,
      votersWhoDidntVote,
      voterTurnout,
      voterStats,
    })
  } catch (error) {
    console.error("SSG dashboard error:", error)
    res.status(500).json({ message: "Server error" })
  }
})

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(500).json({
    message: "Something went wrong!",
    error: process.env.NODE_ENV === "development" ? err.message : {},
  })
})

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({ message: "Route not found" })
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`)
  console.log(`📍 Health check: http://localhost:${PORT}/api/health`)
  console.log(`📍 Available routes:`)
  console.log(`   - POST http://localhost:${PORT}/api/auth/login`)
  console.log(`   - GET  http://localhost:${PORT}/api/users`)
  console.log(`   - GET  http://localhost:${PORT}/api/voters`)
  console.log(`   - GET  http://localhost:${PORT}/api/degrees`)
  console.log(`   - GET  http://localhost:${PORT}/api/elections`)
  console.log(`   - GET  http://localhost:${PORT}/api/audit-logs`)
  console.log(`   - GET  http://localhost:${PORT}/api/dashboard/admin/dashboard`)
  console.log(`   - GET  http://localhost:${PORT}/api/dashboard/committee/dashboard`)
  console.log(`   - GET  http://localhost:${PORT}/api/dashboard/ssg/dashboard`)
})

module.exports = app
