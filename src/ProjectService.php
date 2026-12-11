<?php

namespace App;

use DateTime;
use RuntimeException;
use MongoDB\BSON\UTCDateTime;

class ProjectService
{
  //Conseguir TODOS los proyectos del usuario recibido
  public function getProjects(string $userId): array
  {
    $projects = Database::getCollection("projects");

    $cursor = $projects->find(
      [
        "members" => Database::getObjectId($userId) //Revisa automáticamente en el array
      ],
      [
        "sort" => [
          "updatedAt" => -1,
        ]
      ]
    );

    $projectsArray = [];

    foreach ($cursor as $eachProject) {

      //Pone la fecha en un formato legible para el HTML e ISO
      $formattedUpdatedAt = $eachProject["updatedAt"]?->toDateTime()->format(DateTime::ATOM);

      $projectsArray[] = [
        "projectId" => (string) $eachProject["_id"],
        "projectName" => (string) ($eachProject["name"] ?? ""),
        "projectIsOwner" => (string) $eachProject["ownerId"] === $userId,
        "projectUpdatedAt" => $formattedUpdatedAt
      ];
    }

    return $projectsArray;
  }
  //Conseguir UN proyecto en específico (solo si el usuario es miembro)
  public function getProject(string $userId, string $projectId): array
  {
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

    return [
      "projectId" => (string) $currentProject["_id"],
      "projectName" => (string) ($currentProject["name"] ?? ""),
      "projectIsOwner" => (string) $currentProject["ownerId"] === $userId
    ];
  }
  //Crear un proyecto
  public function createProject(string $userId, string $projectname): array
  {
    $projectname = trim($projectname);

    if ($projectname === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $projects = Database::getCollection("projects");

    $result = $projects->insertOne([
      "ownerId" => Database::getObjectId($userId),
      "name" => $projectname,
      "members" => [
        Database::getObjectId($userId)
      ],
      "updatedAt" => new UTCDateTime()
    ]);

    return [
      "projectId" => (string) $result->getInsertedId()
    ];
  }
}
