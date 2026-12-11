<?php

require_once __DIR__ . '/../../vendor/autoload.php';

use App\AuthService;
use App\Http;
use App\ProjectService;

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  Http::json(["success" => false, "message" => "Método no permitido"], 405);
}

try {
  $auth = new AuthService();
  $user = $auth->requireSessionUser();

  $projects = new ProjectService();

  $result = $projects->createProject(
    $user["userId"],
    $_POST["projectName"] ?? ""
  );

  Http::json([
    "success" => true,
    "projectId" => $result["projectId"]
  ], 201);

} catch (\RuntimeException $e) {
  Http::json([
    "success" => false,
    "message" => $e->getMessage()
  ], $e->getCode() ?: 400);

} catch (\Throwable $e) {
  error_log($e->getMessage());
  Http::json([
    "success" => false,
    "message" => "Ocurrió un error interno"
  ], 500);
}
