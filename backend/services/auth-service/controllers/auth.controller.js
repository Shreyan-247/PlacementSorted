import crypto from "crypto";

import { getAuth } from "firebase-admin/auth";


import { app } from "../configs/firebase.js";
import User from "../model/user.model.js";
import  redis from "../../../shared/redis/redis.js";


export const login = async (req, res) => {

  try {

    const { token } = req.body;

    const decoded = await getAuth(app).verifyIdToken(token);

    let user = await User.findOne({
      firebaseUid: decoded.uid,
    });

    if (!user) {

      user = await User.create({

        firebaseUid: decoded.uid,

        email: decoded.email,

        name: decoded.name

      });

    }

    const sessionId =crypto.randomUUID();

    await redis.set(`session:${sessionId}`, JSON.stringify({
        userId:
        user._id,

        name:
        user.name,

        email:
        user.email,

        interviewCoin:
        user.interviewCoin

      }),"EX", 60 * 60 * 24 * 7);

    res.cookie( "session", sessionId,{
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge:1000 * 60 * 60 * 24 * 7,
      }
    );

    return res.json({ success:true,user});

  } catch (error) {

    return res.status(401).json({ message: error.message, });

  }

};

export const logout = async (req, res) => {
  try {

    const sessionId = req.cookies?.session;

    if (sessionId) {
      await redis.del(`session:${sessionId}`);
    }

    res.clearCookie("session", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
    });

    return res.json({
      success: true,
      message: "Logged out successfully",
    });

  } catch (error) {

    return res.status(500).json({
      success: false,
      message: error.message,
    });

  }
};
export const useInterviewCoins = async (req, res) => {
  try {
const sessionId = req.cookies?.session;

  const session = await redis.get(`session:${sessionId}`)

  const sessionData = JSON.parse(session);

    const { coins, action } = req.body;

    if (!coins) {
      return res.status(400).json({ 
        success: false,
        message: "Coins are required",
      });
    }

    const user = await User.findById(sessionData.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Not enough coins
    if (user.interviewCoin < coins) {
      return res.status(403).json({
        success: false,
        message: "Not enough interview coins",
        interviewCoin: user.interviewCoin,
      });
    }

    // Deduct coins
    user.interviewCoin -= coins;

    await user.save();
    await redis.set(`session:${sessionId}`, JSON.stringify({
        userId:
        user._id,

        name:
        user.name,

        email:
        user.email,

        interviewCoin:
        user.interviewCoin

      }),"EX", 60 * 60 * 24 * 7);


    return res.status(200).json({
      success: true,
      message: "Interview coins updated successfully",
      action,
      interviewCoin: user.interviewCoin,
    });

  } catch (error) {

    console.log(error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });

  }
};




export const addCoins = async (req, res) => {
  try {
    // Only a trusted backend (billing-service, after verifying a payment)
    // may credit coins — proven with a shared secret known only internally.
    const internalSecret = req.headers["x-internal-secret"];

    if (
      !internalSecret ||
      !process.env.INTERNAL_SERVICE_SECRET ||
      internalSecret !== process.env.INTERNAL_SERVICE_SECRET
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
      });
    }

    // Caller is a service, not a logged-in browser — no session cookie
    // to trust, so identify the user explicitly.
    const { userId, coins } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "userId is required",
      });
    }

    if (!coins || coins <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid coins are required",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.interviewCoin += Number(coins);

    await user.save();

    // If this user has an active session, refresh it — best-effort only.
    try {
      const sessionId = req.cookies?.session;
      if (sessionId) {
        const session = await redis.get(`session:${sessionId}`);
        if (session) {
          const sessionData = JSON.parse(session);
          if (String(sessionData.userId) === String(user._id)) {
            await redis.set(
              `session:${sessionId}`,
              JSON.stringify({
                userId: user._id,
                name: user.name,
                email: user.email,
                interviewCoin: user.interviewCoin,
              }),
              "EX",
              60 * 60 * 24 * 7
            );
          }
        }
      }
    } catch (sessionError) {
      console.log("Session refresh skipped:", sessionError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Coins added successfully",
      interviewCoin: user.interviewCoin,
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};