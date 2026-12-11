<?php

namespace App;

use RuntimeException;
use MongoDB\Client;
use MongoDB\Collection;
use MongoDB\BSON\ObjectId;

class Database
{
  private static ?Client $client = null;

  public static function getCollection(string $collectionName): Collection
  {
    if (self::$client === null) {
      self::$client = new Client(getenv("MONGODB_URI"));
    }

    return self::$client->selectCollection(
      getenv("MONGODB_DATABASE"),
      $collectionName
    );
  }

  //Convierte un id recibido del cliente en ObjectId, si no es válido da error 400
  public static function getObjectId(string $id): ObjectId
  {
    if (!preg_match('/^[a-f0-9]{24}$/i', $id)) {
      throw new RuntimeException("Id no válido", 400);
    }

    return new ObjectId($id);
  }
}
