const env = require("../config/env");
const { createAppError } = require("./validators");

const uploadImageToImgBB = async (buffer, filename = "bloodbridge-upload") => {
  if (!env.imgbbApiKey) {
    throw createAppError(
      "Image upload service is not configured. Set IMGBB_API_KEY in backend environment variables.",
      503
    );
  }

  const base64Image = buffer.toString("base64");
  const formData = new FormData();
  formData.append("image", base64Image);
  formData.append("name", filename);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.imgbbApiKey)}`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.success || !data.data?.display_url) {
    const message = data?.error?.message || "Image upload failed. Please try again.";
    throw createAppError(message, 502);
  }

  return {
    url: data.data.display_url,
    deleteUrl: data.data.delete_url || "",
  };
};

module.exports = {
  uploadImageToImgBB,
};
