<?php
session_start();
header("Content-Type: application/json; charset=utf-8");

echo json_encode([
  "authenticated" => isset($_SESSION["user_id"]),
  "admin" => isset($_SESSION["user_id"]) && ($_SESSION["admin"] ?? false) === true,
  "username" => $_SESSION["username"] ?? ""
]);
