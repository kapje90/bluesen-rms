const express = require('express');
const router = express.Router();

router.use(require('./ADS'));
router.use(require('./SWF'));
router.use(require('./UCX'));
router.use(require('./P2'));
router.use(require('./P3'));

module.exports = router;