<?php

namespace App;

class Http
{
  public static function json(array $data, int $status = 200): never
  {
    header("Content-Type: application/json; charset=utf-8");
    http_response_code($status);
    echo json_encode($data);
    exit;
  }
}