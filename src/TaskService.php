<?php

namespace App;

use RuntimeException;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class TaskService
{
  //Conseguir TODAS las tareas de un proyecto en específico
  public function getTasks(string $userId, string $projectId): array
  {
    $tasks = Database::getCollection("tasks");
    $projects = Database::getCollection("projects");

    $currentProject = $projects->findOne(
      [
        "_id" => Database::getObjectId($projectId),
        "members" => Database::getObjectId($userId)
      ]
    );

    if (!$currentProject) {
      throw new RuntimeException("Proyecto no encontrado o sin acceso", 404);
    }

    $filter = [
      "projectId" => Database::getObjectId($projectId)
    ];

    //Si no es el propietario solo ve las tareas que tiene compartidas
    if ((string) $currentProject["ownerId"] !== $userId) {
      $filter["assignedTo"] = Database::getObjectId($userId);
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
          "done" => 1,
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

      $checklistArray = [];

      foreach ((array) ($eachTask["checklist"] ?? []) as $eachItem) {
        $checklistArray[] = [
          "text" => (string) $eachItem["text"],
          "done" => (bool) $eachItem["done"]
        ];
      }

      $tasksArray[] = [
        "taskId" => (string) $eachTask["_id"],
        "taskStatus" => (int) $eachTask["status"],
        "taskTitle" => (string) ($eachTask["title"] ?? ""),
        "taskDescription" => (string) ($eachTask["description"] ?? ""),
        "taskDone" => (bool) ($eachTask["done"] ?? false),
        "taskChecklist" => $checklistArray,
        "taskAssignedUsers" => $assignedUsers
      ];
    }

    return $tasksArray;
  }
  //Crear una tarea (solo el propietario), siempre empieza en la lista 0 (idea)
  public function createTask(string $userId, string $projectId, string $title, string $description, array $checklistTexts): array
  {
    $title = trim($title);

    if ($title === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $projects = Database::getCollection("projects");
    $tasks = Database::getCollection("tasks");

    $currentProject = $projects->findOne(
      [
        "_id" => Database::getObjectId($projectId)
      ]
    );

    if (!$currentProject) {
      throw new RuntimeException("Proyecto no encontrado o sin acceso", 404);
    }

    if ((string) $currentProject["ownerId"] !== $userId) {
      throw new RuntimeException("Solo el propietario puede crear tareas", 403);
    }

    //Cada input de sub-tarea es un elemento de la checklist (los vacíos se ignoran)
    $checklist = [];

    foreach ($checklistTexts as $eachText) {
      $eachText = trim((string) $eachText);

      if ($eachText !== "") {
        $checklist[] = [
          "text" => $eachText,
          "done" => false
        ];
      }
    }

    $result = $tasks->insertOne([
      "projectId" => $currentProject["_id"],
      "title" => $title,
      "description" => trim($description),
      "status" => 0,
      "done" => false,
      "assignedTo" => [],
      "checklist" => $checklist
    ]);

    $this->updateProjectDate($currentProject["_id"]);

    return [
      "taskId" => (string) $result->getInsertedId()
    ];
  }
  //Mover una tarea de lista (solo el propietario)
  public function moveTask(string $userId, string $taskId, int $status): void
  {
    if ($status < 0 || $status > 3) {
      throw new RuntimeException("Lista no válida", 400);
    }

    $tasks = Database::getCollection("tasks");

    [$currentTask, $currentProject] = $this->getTaskAndProject($taskId);

    if ((string) $currentProject["ownerId"] !== $userId) {
      throw new RuntimeException("Solo el propietario puede mover tareas", 403);
    }

    $tasks->updateOne(
      ["_id" => $currentTask["_id"]],
      ['$set' => ["status" => $status]]
    );

    $this->updateProjectDate($currentProject["_id"]);
  }
  //Marcar como completada la tarea (solo el propietario) o un elemento de su checklist (propietario o con la tarea compartida)
  public function completeTask(string $userId, string $taskId, ?int $checklistIndex, bool $done): void
  {
    $tasks = Database::getCollection("tasks");

    [$currentTask, $currentProject] = $this->getTaskAndProject($taskId);

    $isOwner = (string) $currentProject["ownerId"] === $userId;
    $isAssigned = false;

    foreach ((array) ($currentTask["assignedTo"] ?? []) as $eachUserId) {
      if ((string) $eachUserId === $userId) {
        $isAssigned = true;
      }
    }

    if (!$isOwner && !$isAssigned) {
      throw new RuntimeException("Tarea no encontrada o sin acceso", 404);
    }

    if ($checklistIndex === null) {
      //Tarea en general: solo el propietario
      if (!$isOwner) {
        throw new RuntimeException("Solo el propietario puede completar la tarea", 403);
      }

      $field = "done";
    } else {
      //Elemento de la checklist
      $checklistCount = count((array) ($currentTask["checklist"] ?? []));

      if ($checklistIndex < 0 || $checklistIndex >= $checklistCount) {
        throw new RuntimeException("Elemento de checklist no válido", 400);
      }

      $field = "checklist.$checklistIndex.done";
    }

    $tasks->updateOne(
      ["_id" => $currentTask["_id"]],
      ['$set' => [$field => $done]]
    );

    $this->updateProjectDate($currentProject["_id"]);
  }
  //Compartir una tarea con otro usuario (solo el propietario) y avisarle con una notificación
  public function shareTask(string $userId, string $taskId, string $username): void
  {
    $username = trim($username);

    if ($username === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $tasks = Database::getCollection("tasks");
    $projects = Database::getCollection("projects");
    $users = Database::getCollection("users");
    $notifications = Database::getCollection("notifications");

    [$currentTask, $currentProject] = $this->getTaskAndProject($taskId);

    if ((string) $currentProject["ownerId"] !== $userId) {
      throw new RuntimeException("Solo el propietario puede compartir tareas", 403);
    }

    $invitedUser = $users->findOne(["username" => $username]);

    if (!$invitedUser) {
      throw new RuntimeException("Usuario no encontrado", 404);
    }

    if ((string) $invitedUser["_id"] === $userId) {
      throw new RuntimeException("No puedes compartir una tarea contigo mismo", 400);
    }

    foreach ((array) ($currentTask["assignedTo"] ?? []) as $eachUserId) {
      if ((string) $eachUserId === (string) $invitedUser["_id"]) {
        throw new RuntimeException("La tarea ya está compartida con este usuario", 409);
      }
    }

    $owner = $users->findOne(["_id" => Database::getObjectId($userId)]);

    $tasks->updateOne(
      ["_id" => $currentTask["_id"]],
      ['$addToSet' => ["assignedTo" => $invitedUser["_id"]]]
    );

    //Para que pueda entrar al proyecto tiene que ser miembro
    $projects->updateOne(
      ["_id" => $currentProject["_id"]],
      ['$addToSet' => ["members" => $invitedUser["_id"]]]
    );

    $notifications->insertOne([
      "userId" => $invitedUser["_id"],
      "projectId" => $currentProject["_id"],
      "taskId" => $currentTask["_id"],
      "text" => $owner["username"] . " te ha compartido la tarea \"" . $currentTask["title"] . "\" del proyecto \"" . $currentProject["name"] . "\"",
      "read" => false,
      "createdAt" => new UTCDateTime()
    ]);

    $this->updateProjectDate($currentProject["_id"]);
  }
  //Eliminar una tarea (solo el propietario) junto a sus notificaciones
  public function deleteTask(string $userId, string $taskId): void
  {
    $tasks = Database::getCollection("tasks");
    $notifications = Database::getCollection("notifications");

    [$currentTask, $currentProject] = $this->getTaskAndProject($taskId);

    if ((string) $currentProject["ownerId"] !== $userId) {
      throw new RuntimeException("Solo el propietario puede eliminar tareas", 403);
    }

    $notifications->deleteMany(["taskId" => $currentTask["_id"]]);
    $tasks->deleteOne(["_id" => $currentTask["_id"]]);

    $this->updateProjectDate($currentProject["_id"]);
  }
  //Conseguir una tarea y el proyecto al que pertenece
  private function getTaskAndProject(string $taskId): array
  {
    $tasks = Database::getCollection("tasks");
    $projects = Database::getCollection("projects");

    $currentTask = $tasks->findOne(
      [
        "_id" => Database::getObjectId($taskId)
      ]
    );

    if (!$currentTask) {
      throw new RuntimeException("Tarea no encontrada o sin acceso", 404);
    }

    $currentProject = $projects->findOne(
      [
        "_id" => $currentTask["projectId"]
      ]
    );

    if (!$currentProject) {
      throw new RuntimeException("Proyecto no encontrado o sin acceso", 404);
    }

    return [$currentTask, $currentProject];
  }
  //Actualiza la fecha del proyecto para que suba en la lista
  private function updateProjectDate(ObjectId $projectId): void
  {
    $projects = Database::getCollection("projects");

    $projects->updateOne(
      ["_id" => $projectId],
      ['$set' => ["updatedAt" => new UTCDateTime()]]
    );
  }
}
