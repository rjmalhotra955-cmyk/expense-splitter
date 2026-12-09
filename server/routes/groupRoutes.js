const express = require('express');
const router = express.Router();
const {
  createGroup,
  getUserGroups,
  getGroupById,
  addMember,
} = require('../controllers/groupController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect); // Protects all group routes below

router.route('/').post(createGroup).get(getUserGroups);
router.route('/:groupId').get(getGroupById);
router.route('/:groupId/members').post(addMember);

module.exports = router;
