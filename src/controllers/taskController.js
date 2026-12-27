function createTaskController(taskService) {
  return {
    listTasks(req, res) {
      const { status, priority } = req.query;
      const tasks = taskService.listTasks({
        status: status === undefined ? undefined : String(status),
        priority: priority === undefined ? undefined : String(priority),
      });
      res.status(200).json({ count: tasks.length, data: tasks });
    },

    getTask(req, res) {
      const task = taskService.getTaskById(req.params.id);
      res.status(200).json({ data: task });
    },

    createTask(req, res) {
      const task = taskService.createTask(req.body);
      res.status(201).json({ data: task });
    },

    updateTask(req, res) {
      const task = taskService.updateTask(req.params.id, req.body);
      res.status(200).json({ data: task });
    },

    deleteTask(req, res) {
      const deleted = taskService.deleteTask(req.params.id);
      res.status(200).json({ message: 'Task deleted.', id: deleted.id, data: deleted });
    },
  };
}

module.exports = { createTaskController };
