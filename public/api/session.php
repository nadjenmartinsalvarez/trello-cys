<?php

require_once __DIR__ . '/../../vendor/autoload.php';

use App\AuthService;
use App\Http;

$auth = new AuthService();
$user = $auth->getSessionUser();

Http::json([
  "authenticated" => $user !== null,
  "username" => $user["username"] ?? null,
  "admin" => $user["admin"] ?? false
]);
