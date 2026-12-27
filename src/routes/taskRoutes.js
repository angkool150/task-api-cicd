const express = require('express');
const { createTaskController } = require('../controllers/taskController');

function createTaskRoutes(taskService) {
  const router = express.Router();
  const controller = createTaskController(taskService);

  router.get('/', controller.listTasks);
  router.get('/:id', controller.getTask);
  router.post('/', controller.createTask);
  router.put('/:id', controller.updateTask);
  router.delete('/:id', controller.deleteTask);

  return router;
}

module.exports = { createTaskRoutes };
