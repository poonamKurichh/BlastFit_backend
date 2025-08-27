const User = require('../models/user');
const generateToken = require('../Utils/generateToken');
const mailer = require('nodemailer')

const { sendMail } = require('../utils/sendMail');


exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  console.log('REGISTER HIT', req.body);
    if (!name || !email || !password) {
        return res.status(400).json({ message: 'Please fill all fields' });
    }

  try {
    const userExists = await User.findOne({ email });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const user = await User.create({ name, email, password });
    /* Generate otp and send email
    const otp = Math.floor(100000 + Math.random() * 900000);
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // ⏱ 10 minutes from now
    user.otp = otp;
    user.otpExpires = otpExpires;
    await user.save();
    // Here you would typically send the OTP to the user's email
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Verify your email- LiftVerse Pro',
      html: `<h1>Welcome to LiftVerse Pro</h1>
             <p>Thank you for registering. Please verify your email by entering the OTP given below:</p>
             <h2>${otp}</h2>
             <p>If you did not register, please ignore this email.</p>
             <p>Best regards,</p>
             <p>LiftVerse Pro Team</p>`,
        };
    await sendMail(mailOptions);
    // Send response
    res.status(201).json({
     msg: 'Registration is successfull. ',
    });*/
    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      isVerified: user.isVerified,
      token: generateToken(user._id, req.headers['x-device'] || 'web'), // Use device info from headers
      msg: 'Registration is successfull.',
    });
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};
// update the user profile with fitness data...
exports.updateFitnessProfile = async (req, res) => {
  const { userid } = req.params;
  console.log('updating fitness profile data:', userid, req.body);
  if (req.user._id.toString() !== userid) {
    return res.status(403).json({ message: 'Unauthorized' });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(userid, req.body, { new: true });
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: 'Error updating profile', error });
  }
};

// send otp after the user fitness profile completes:
exports.send_otp = async (req, res) => {
  console.log('💡 sendOtp invoked with userId:', req.params.userId);

  try {
    const { userId } = req.params;
    const user = await User.findById(userId);
    console.log('💡 Found user:', user ? user._id : 'none');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Example OTP logic
    const otp = Math.floor(100000 + Math.random() * 900000);
    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log('💡 OTP saved:', otp);

    await sendMail({
        from: process.env.EMAIL_USER,
        to: user.email,
        subject: 'Verify your email- LiftVerse Pro',
        html: `<h1>Welcome to LiftVerse Pro</h1>
               <p>Thank you for registering. Please verify your email by entering the OTP given below:</p>
               <h2>${otp}</h2>
               <p>If you did not register, please ignore this email.</p>
               <p>Best regards,</p>
               <p>LiftVerse Pro Team</p>`,
          }
    );
    
    console.log('💡 Mail sent to:', user.email);
    res.json({ message: 'OTP sent successfully' });
  } catch (err) {
    console.error('❌ sendOtp error:', err);
    res.status(500).json({ message: 'OTP send failed', error: err.message });
  }
};
/*
exports.send_otp = async (req, res) => {
  const { userId } = req.params;
  console.log('hitting send otp api', userId);

  if (req.user._id.toString() !== userId) {
    return res.status(403).json({ message: 'Unauthorized request' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.isVerified) {
      return res.status(400).json({ message: 'User already verified.' });
    }
     // Generate otp and send email
     const otp = Math.floor(100000 + Math.random() * 900000);
     const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // ⏱ 10 minutes from now
     user.otp = otp;
     user.otpExpires = otpExpires;
     await user.save();
     // Here you would typically send the OTP to the user's email
     const mailOptions = {
       from: process.env.EMAIL_USER,
       to: email,
       subject: 'Verify your email- LiftVerse Pro',
       html: `<h1>Welcome to LiftVerse Pro</h1>
              <p>Thank you for registering. Please verify your email by entering the OTP given below:</p>
              <h2>${otp}</h2>
              <p>If you did not register, please ignore this email.</p>
              <p>Best regards,</p>
              <p>LiftVerse Pro Team</p>`,
         };
     await sendMail(mailOptions);
     res.json({ message: 'OTP sent successfully. Please verify your email to avail the services.' });
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};
*/
// Login user
exports.login = async (req, res) => {
  const { email, password } = req.body;
  console.log('LOGIN HIT', req.body);

  try {
    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (!user.isVerified) {
        return res.status(403).json({
          _id: user._id,
          name: user.name,
          email: user.email,
          token: generateToken(user._id,req.headers['x-device'] || 'web'),
          isVerified: user.isVerified,
          message: 'Please complete the fitness profile and verify your email to proceed.' })
    }
      

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      isVerified: user.isVerified,
      token: generateToken(user._id),
    });
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};
//verify otp for registration
exports.otp_verify = async (req, res) => {
    const { email, otp } = req.body;
    console.log('OTP VERIFY HIT', req.body);
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ message: 'User not found' });
  
      if (!user.otp || user.otp != otp) {
        return res.status(400).json({ message: 'Invalid OTP' });
      }
  
      const now = new Date();
      if (!user.otpExpires || user.otpExpires < now) {
        return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
      }
  
      // OTP is valid
      user.isVerified = true;
      user.otp = null;
      user.otpExpires = null;
      await user.save();
  
      res.status(200).json({ 
        user:user,
        token: generateToken(user._id),
        message: 'OTP verified successfully' 
      });
  
    } catch (err) {
      res.status(500).json({ message: 'Server Error', error: err.message });
    }
  };
  
// resend otp for registration
exports.resend_otp = async (req, res) => {
    const { email } = req.body;
  
    try {
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
  
      const now = new Date();
      if (user.otpExpires && user.otpExpires > now) {
        const secondsLeft = Math.floor((user.otpExpires - now) / 1000);
        return res.status(429).json({
          message: `Please wait ${secondsLeft} seconds before requesting another OTP.`,
        });
      }
  
      // Generate new OTP and set expiry (e.g., 5 minutes from now)
      const otp = Math.floor(100000 + Math.random() * 900000);
      const expiryTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
  
      user.otp = otp;
      user.otpExpires = expiryTime;
      await user.save();
  
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Resend OTP - LiftVerse Pro',
        html: `<h1>Resend OTP</h1>
               <p>Your new OTP is:</p>
               <h2>${otp}</h2>
               <p>This OTP is valid for 5 minutes.</p>`,
      };
  
      await sendMail(mailOptions);
      res.json({ message: 'OTP resent successfully' });
  
    } catch (err) {
      res.status(500).json({ message: 'Server Error', error: err.message });
    }
  };
// Forget password  
exports.forget_password = async (req, res) => {
    const { email } = req.body;
  
    try {
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
  
      const now = new Date();
      if (user.passresetOtpExpires && user.passresetOtpExpires > now) {
        const secondsLeft = Math.floor((user.passresetOtpExpires - now) / 1000);
        return res.status(429).json({
          message: `Please wait ${secondsLeft} seconds before requesting a new OTP.`,
        });
      }
  
      // Generate OTP and expiry time (5 min)
      const otp = Math.floor(100000 + Math.random() * 900000);
      const expiryTime = new Date(Date.now() + 5 * 60 * 1000);
  
      user.passresetOtp = otp;
      user.passresetOtpExpires = expiryTime;
      await user.save();
  
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Password Reset OTP - LiftVerse Pro',
        html: `<h1>Password Reset Request</h1>
               <p>Your OTP for password reset is:</p>
               <h2>${otp}</h2>
               <p>This OTP is valid for 5 minutes.</p>`,
      };
  
      await sendMail(mailOptions);
      res.json({ message: 'OTP sent successfully' });
    }
    catch (err) {
      res.status(500).json({ message: 'Server Error', error: err.message });
    }
  };
// Reset password  
exports.reset_password = async (req, res) => {
    const { email, otp, newPassword } = req.body;
  
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(404).json({ message: 'User not found' });
  
      if (user.passresetOtp !== otp) {
        return res.status(400).json({ message: 'Invalid OTP' });
      }
  
      const now = new Date();
      if (!user.passresetOtpExpires || user.passresetOtpExpires < now) {
        return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
      }
  
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
      }
  
      // Reset password and clear OTP
      user.password = newPassword;
      user.passresetOtp = null;
      user.passresetOtpExpires = null;
      await user.save();
  
      res.json({ message: 'Password reset successfully' });
    }
    catch (err) {
      res.status(500).json({ message: 'Server Error', error: err.message });
    }
  };
// Change password  
exports.change_password = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user._id;

  try {
    const user = await User.findById(userId);
    if (!user || !(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (newPassword) user.password = newPassword;

    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};
// Get user profile
exports.profile = async (req, res) => {
  const userId = req.user._id;
  console.log('fetching user profile', req.user._id);

  try {
    const user = await User.findById(userId).select('-password');
      console.log('User profile fetched:', user);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      name: user.name,
      email: user.email,
      isVerified: user.isVerified,
      role: user.role, // e.g., 'user', 'admin'
      _id: user._id,
      phone: user.phone,
      profilePicture: user.profilePicture,
      age: user.age,
      gender: user.gender,
      address: user.address
    });
  } catch (err) {
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};

// Update user profile
exports.update_user = async (req, res) => {
  const userId = req.user._id;
  const { name, phone, profilePicture, age, gender, address } = req.body;
  console.log('Update user request:', req.body);
  try {
    const user = await User.findById(userId);
    console.log('User found for update:', user);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Update fields only if provided
    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (profilePicture) user.profilePicture = profilePicture;
    if (age !== undefined) user.age = age;
    if (gender) user.gender = gender;
    if (address) user.address = address;

    await user.save();
    res.json({ message: 'User updated successfully', user });
  } catch (err) {
    console.error('Update user error:', err); // <-- log full error
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};

// Delete user account
exports.deleteUser = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(400).json({ message: 'User ID missing in request' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    await user.deleteOne(); // better than `.remove()` which is deprecated
    res.json({ message: 'User deleted successfully' });

  } catch (err) {
    console.error('Delete error:', err.message);
    res.status(500).json({ message: 'Server Error', error: err.message });
  }
};



