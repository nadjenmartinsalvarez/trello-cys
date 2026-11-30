<?php

namespace App;

use MongoDB\Client;
use MongoDB\Collection;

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
}
