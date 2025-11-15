import prisma from "./prisma.js";

export async function createTask(task) {
  const output = await prisma.task.create({
    data: {
      task: task.task,
      isCompleted: false,
    },
  });
  return output;
}

export async function getAllTasks() {
  const tasks = await prisma.task.findMany();
  return tasks;
}

export async function searchTask(search) {
  const tasks = await prisma.task.findMany({
    where: {
      task: {
        contains: search,
        mode: "insensitive",
      },
    },
  }); 
  return tasks;
}

export async function deleteTaskById(input) {
  await prisma.task.delete({
    where: {
      id: parseInt(input.id),
    },
  });
}

export async function completeTaskById(input){
    await prisma.task.update({
        where: {
            id: parseInt(input.id)
        },
        data: {
            isCompleted: true
        }
    })
}