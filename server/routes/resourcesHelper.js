const express = require('express');
const { validateBody } = require('../middleware/validate');
const { resourceCreateSchema } = require('../validation/academicSchemas');

function createResourcesRouter({ getAdminClient }) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('academic_resources')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) return res.status(500).json({ error: error.message });
      return res.json({ resources: data || [] });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', validateBody(resourceCreateSchema), async (req, res, next) => {
    try {
      const v = req.validated;
      const adminClient = getAdminClient();
      const { data, error } = await adminClient
        .from('academic_resources')
        .insert({
          title: v.title,
          class_grade: v.classGrade,
          resource_type: v.resourceType,
          subject: v.subject || null,
          file_url: v.fileUrl,
          is_published: true,
          created_by: req.profile.id
        })
        .select('*')
        .single();

      if (error) return res.status(400).json({ error: error.message });
      return res.status(201).json({ resource: data });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const adminClient = getAdminClient();
      const { error } = await adminClient.from('academic_resources').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      return res.json({ message: 'Academic resource deleted.' });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = { createResourcesRouter };
