const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.get('/customer', authorize(ROLES.CUSTOMER), dashboardController.getCustomerDashboard);
router.get('/employee', authorize(ROLES.EMPLOYEE), dashboardController.getEmployeeDashboard);
router.get('/admin', authorize(ROLES.ADMIN), dashboardController.getAdminDashboard);

module.exports = router;
