const User = require("../models/User");
const DonationRequest = require("../models/DonationRequest");
const Funding = require("../models/Funding");

const getDashboardStats = async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalRequests,
      pendingRequests,
      inProgressRequests,
      doneRequests,
      fundingAgg,
    ] = await Promise.all([
      User.countDocuments(),
      DonationRequest.countDocuments(),
      DonationRequest.countDocuments({ status: "pending" }),
      DonationRequest.countDocuments({ status: "inprogress" }),
      DonationRequest.countDocuments({ status: "done" }),
      Funding.aggregate([
        { $match: { status: "verified" } },
        {
          $group: {
            _id: null,
            totalFunding: { $sum: "$amount" },
            fundingCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totalFunding = fundingAgg[0]?.totalFunding || 0;
    const fundingCount = fundingAgg[0]?.fundingCount || 0;

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalFunding,
        fundingCount,
        totalDonationRequests: totalRequests,
        pendingRequests,
        inProgressRequests,
        doneRequests,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getPublicHighlights = async (_req, res, next) => {
  try {
    const [activeDonors, fulfilledRequests, pendingRequests] = await Promise.all([
      User.countDocuments({ status: "active" }),
      DonationRequest.countDocuments({ status: "done" }),
      DonationRequest.countDocuments({ status: "pending" }),
    ]);

    res.json({
      success: true,
      highlights: {
        activeDonors,
        fulfilledRequests,
        pendingRequests,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
  getPublicHighlights,
};
