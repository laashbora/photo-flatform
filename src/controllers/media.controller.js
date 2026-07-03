const crypto = require("crypto");
const { generateUploadUrl } = require("../utils/presignedUrl");

const getUploadUrl = async (req, res) => {
  try {
    const { fileName, contentType } = req.body;

    if (!fileName || !contentType) {
      return res.status(400).json({
        success: false,
        message: "fileName and contentType are required",
      });
    }

    const extension = fileName.split(".").pop();

    const key = `uploads/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const uploadUrl = await generateUploadUrl(key, contentType);

    return res.status(200).json({
      success: true,
      uploadUrl,
      key,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate upload URL",
    });
  }
};

module.exports = {
  getUploadUrl,
};