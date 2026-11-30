<?php

require_once __DIR__ . '/../../vendor/autoload.php';

use App\AuthService;
use App\Http;

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  Http::json(["success" => false, "message" => "Método no permitido"], 405);
}

$auth = new AuthService();
$auth->logout();

Http::json(["success" => true]);
