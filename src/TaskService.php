<?php

namespace App;

use RuntimeException;
use MongoDB\BSON\ObjectId;

class TaskService
{
  //Conseguir TODAS las tareas de un proyecto en específico
  public function getTasks(string $projectId): array
  {
    if (empty($_SESSION["userId"])) {
      throw new RuntimeException("No autorizado", 401);
    }

    $tasks = Database::getCollection("tasks");
    $projects = Database::getCollection("projects");

    $currentProject = $projects->findOne(
      [
        "_id" => new ObjectId($projectId),
        "members" => new ObjectId($_SESSION["userId"])
      ]
    );

    if (!$currentProject) {
      throw new RuntimeException("Proyecto no encontrado o sin acceso", 404);
    }

    $filter = [
      "projectId" => new ObjectId($projectId)
    ];

    if ((string) $currentProject["ownerId"] !== $_SESSION["userId"]) {
      $filter["assignedTo"] = new ObjectId($_SESSION["userId"]);
    }

    $cursor = $tasks->aggregate([
      ['$match' => $filter],
      [
        '$lookup' => [
          "from" => "users",
          "localField" => "assignedTo",
          "foreignField" => "_id",
          "as" => "assignedUsers"
        ]
      ],
      [
        '$project' => [
          "title" => 1,
          "description" => 1,
          "status" => 1,
          "checklist" => 1,
          "assignedUsers._id" => 1,
          "assignedUsers.username" => 1
        ]
      ]
    ]);

    $tasksArray = [];

    foreach ($cursor as $eachTask) {

      $assignedUsers = array_map(
        fn($user) => [
          "userId" => (string) $user["_id"],
          "username" => (string) $user["username"]
        ],
        (array) ($eachTask["assignedUsers"] ?? [])
      );

      $tasksArray[] = [
        "taskId" => (string) $eachTask["_id"],
        "taskStatus" => (int) $eachTask["status"],
        "taskName" => (string) ($eachTask["name"] ?? ""),
        "taskAssignedTo" => (array) ($eachTask["assignedTo"] ?? []),

      ];
    }
    Http::json($tasksArray);
  }
}