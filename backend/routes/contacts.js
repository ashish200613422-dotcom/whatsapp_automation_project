
import express from "express";
 
import {
    addContact,
    addContactsBulk,
    importContactsCsv,
    downloadCsvTemplate,
    getContacts,
    updateContact,
    updateContactConsent,
    updateSuppression,
    listAttributes, createAttribute, listTags, createTag, listSegments, saveSegment, getSegmentContacts
} from "../controllers/contacts.js";
 
import { authMiddleware } from "../middleware/auth.js";
import { uploadCsv } from "../middleware/uploadcsv.js";
 
 
const router = express.Router();
 
 
// All contact routes require authentication
 
router.use(authMiddleware);

router.get("/attributes", listAttributes);
router.post("/attributes", createAttribute);
router.get("/tags", listTags);
router.post("/tags", createTag);
router.get("/segments", listSegments);
router.post("/segments", saveSegment);
router.get("/segments/:id/contacts", getSegmentContacts);
router.patch("/:id/consent", updateContactConsent);
router.patch("/:id/suppression", updateSuppression);
router.patch("/:id", updateContact);
 
 
// Sample CSV file
 
router.get("/template", downloadCsvTemplate);
 
 
// Import from CSV (multipart/form-data, field name "file")
 
router.post("/import", uploadCsv, importContactsCsv);
 
 
// Add several contacts from a JSON array
 
router.post("/bulk", addContactsBulk);
 
 
// List contacts
 
router.get("/", getContacts);
 
 
// Add one contact
 
router.post("/", addContact);
 
 
export default router;
