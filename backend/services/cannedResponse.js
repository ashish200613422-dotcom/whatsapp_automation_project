import CannedResponse from "../models/cannedResponse.js";

function validateInput({ title, body }) {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  const cleanBody = typeof body === "string" ? body.trim() : "";
  if (!cleanTitle || cleanTitle.length > 80) throw Object.assign(new Error("A title of 1 to 80 characters is required"), { statusCode: 400 });
  if (!cleanBody || cleanBody.length > 2000) throw Object.assign(new Error("A response of 1 to 2,000 characters is required"), { statusCode: 400 });
  return { title: cleanTitle, body: cleanBody };
}

export const listCannedResponses = (userId) => CannedResponse.find({ userId }).sort({ title: 1 }).lean();

export const createCannedResponse = async ({ userId, memberId, title, body }) => {
  try {
    return await CannedResponse.create({ userId, createdBy: memberId, ...validateInput({ title, body }) });
  } catch (error) {
    if (error.code === 11000) throw Object.assign(new Error("A saved response with this title already exists"), { statusCode: 409 });
    throw error;
  }
};

export const updateCannedResponse = async ({ userId, responseId, title, body }) => {
  let response;
  try {
    response = await CannedResponse.findOneAndUpdate(
      { _id: responseId, userId }, { $set: validateInput({ title, body }) }, { new: true, runValidators: true }
    );
  } catch (error) {
    if (error.code === 11000) throw Object.assign(new Error("A saved response with this title already exists"), { statusCode: 409 });
    throw error;
  }
  if (!response) throw Object.assign(new Error("Saved response not found"), { statusCode: 404 });
  return response;
};

export const deleteCannedResponse = async ({ userId, responseId }) => {
  const response = await CannedResponse.findOneAndDelete({ _id: responseId, userId });
  if (!response) throw Object.assign(new Error("Saved response not found"), { statusCode: 404 });
  return response;
};
