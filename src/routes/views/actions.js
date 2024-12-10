const express = require('express');
const router = express.Router();

router.get('/refresh', (req, res) => {
  res.render('actions/refresh');
});

router.get('/refresh-ok', (req, res) => {
  res.render('actions/refresh-ok');
});

module.exports = router;