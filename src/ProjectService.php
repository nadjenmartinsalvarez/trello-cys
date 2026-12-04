<?php

namespace App;

use DateTime;
use RuntimeException;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class ProjectService
{
  //Conseguir TODOS los proyectos de el usuario con la sesión activa
  public function getProjects(): void
  {
    if (empty($_SESSION["userId"])) {
      throw new RuntimeException("No autorizado", 401);
    }

    $projects = Database::getCollection("projects");

    $cursor = $projects->find(
      [
        "members" => new ObjectId($_SESSION["userId"]) //Revisa automáticamente en el array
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
        "projectUpdatedAt" => $formattedUpdatedAt
      ];
    }
    Http::json($projectsArray);
  }
  //Crear un proyecto
  public function createProject(string $projectname): void
  {
    if ($projectname === "") {
      throw new RuntimeException("Completa todos los campos", 400);
    }

    $projects = Database::getCollection("projects");

    $projects->insertOne([
      "projectname" => $projectname,
      "ownerId" => $_SESSION["userId"],
      "members" => [
        $_SESSION["userId"]
      ],
      "updatedAt" => new UTCDateTime()
    ]);
  }
}