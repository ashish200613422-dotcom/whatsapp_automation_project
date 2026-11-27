
import express from "express";

import {
    addContact,
    addContactsBulk,
    importContactsCsv,
    downloadCsvTemplate,
    exportContactsCsv,
    getContacts,
    updateContact,
    getContactById,
    getContactCampaignHistory,
    getContactTimelineController,
    addContactNote,
    recordContactEvent,
    deleteContact,
    updateContactConsent,
    updateSuppression,
    listAttributes,
    createAttribute,
    listTags,
    createTag,
    listSegments,
    saveSegment,
    deleteSegment,
    getSegmentContacts
} from "../controllers/contacts.js";

import { authMiddleware, blockAnalystWrites, requireWorkspaceRoles } from "../middleware/auth.js";
import { uploadCsv } from "../middleware/uploadcsv.js";

const router = express.Router();

// All contact routes require authentication

router.use(authMiddleware);
router.use(blockAnalystWrites);
const manageContactData = requireWorkspaceRoles("owner", "admin", "manager", "agent");
const manageContactDefinitions = requireWorkspaceRoles("owner", "admin", "manager");
const manageContactCompliance = requireWorkspaceRoles("owner", "admin", "manager");

router.get("/attributes", listAttributes);
router.post("/attributes", manageContactDefinitions, createAttribute);
router.get("/tags", listTags);
router.post("/tags", manageContactDefinitions, createTag);
router.get("/segments", listSegments);
router.post("/segments", manageContactDefinitions, saveSegment);
router.delete("/segments/:id", manageContactDefinitions, deleteSegment);
router.get("/segments/:id/contacts", getSegmentContacts);

// Sample and export downloads must be registered before the dynamic contact route.
router.get("/template", downloadCsvTemplate);
router.get("/export", exportContactsCsv);

router.get("/:id/campaigns", getContactCampaignHistory);
router.get("/:id/timeline", getContactTimelineController);
router.get("/:id", getContactById);
router.patch("/:id/consent", manageContactCompliance, updateContactConsent);
router.patch("/:id/suppression", manageContactCompliance, updateSuppression);
router.patch("/:id", manageContactData, updateContact);
router.post("/:id/notes", manageContactData, addContactNote);
router.post("/:id/events", manageContactData, recordContactEvent);
router.delete("/:id", manageContactCompliance, deleteContact);

// Import from CSV (multipart/form-data, field name "file")

router.post("/import", manageContactDefinitions, uploadCsv, importContactsCsv);

// Add several contacts from a JSON array

router.post("/bulk", manageContactDefinitions, addContactsBulk);

// List contacts

router.get("/", getContacts);

// Add one contact

router.post("/", manageContactData, addContact);
 
 
export default router;
