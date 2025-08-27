const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  register,
  login,
  profile,
  deleteUser,
  send_otp,
  otp_verify,
  change_password,
  forget_password,
  reset_password,
  resend_otp, // ✅ fixed name
  update_user,
  updateFitnessProfile
} = require('../controllers/authController');

console.log('>>> typeof profile:', typeof profile); // ✅ Should print: 'function'
console.log('>>> typeof deleteUser:', typeof deleteUser); // ✅ Should print: 'function'

router.post('/register', register);
router.post('/login', login);
router.get('/profile', protect, profile);
router.delete('/delete', protect, deleteUser);
router.post('/otp_verify', otp_verify);
router.post('/forget_password', forget_password);
router.post('/reset_password', reset_password);
router.post('/change_password', protect, change_password);
router.post('/resend_otp', resend_otp); // ✅ fixed route and name
router.patch('/update', protect, update_user);
router.put('/update-profile/:userid',protect, updateFitnessProfile); // update fitness related data such as fitness goal etc..
router.post('/send-otp/:userId', protect, send_otp);

module.exports = router;
