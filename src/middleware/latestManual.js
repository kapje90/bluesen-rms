const config = require('../../config');
const path = require('path');

/**
 * 
 * @param {import("express").Request} req 
 * @param {import("express").Response} res 
 * @param {import("express").NextFunction} next 
 * @returns 
 */
const latestManual = (req, res, next) => {
  const filePath = path.join(
    __dirname, 
    `../../public/manuals/${config.LAST_MUNUAL_FILE_NAME}`
  );
  
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(filePath);
};

module.exports = latestManual;