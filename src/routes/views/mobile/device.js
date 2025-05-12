const express = require('express');
const router = express.Router();

router.use(require('./ADS'));
router.use(require('./UCX'));

module.exports = router;