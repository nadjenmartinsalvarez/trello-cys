<?php

namespace App;

use DateTime;

class NotificationService
{
  //Conseguir las últimas notificaciones del usuario recibido
  public function getNotifications(string $userId): array
  {
    $notifications = Database::getCollection("notifications");

    $cursor = $notifications->find(
      [
        "userId" => Database::getObjectId($userId)
      ],
      [
        "sort" => [
          "createdAt" => -1,
        ],
        "limit" => 20
      ]
    );

    $notificationsArray = [];

    foreach ($cursor as $eachNotification) {

      $formattedCreatedAt = $eachNotification["createdAt"]?->toDateTime()->format(DateTime::ATOM);

      $notificationsArray[] = [
        "notificationId" => (string) $eachNotification["_id"],
        "notificationText" => (string) ($eachNotification["text"] ?? ""),
        "notificationProjectId" => (string) $eachNotification["projectId"],
        "notificationRead" => (bool) ($eachNotification["read"] ?? false),
        "notificationCreatedAt" => $formattedCreatedAt
      ];
    }

    return $notificationsArray;
  }
  //Marcar TODAS las notificaciones del usuario como leídas
  public function readNotifications(string $userId): void
  {
    $notifications = Database::getCollection("notifications");

    $notifications->updateMany(
      [
        "userId" => Database::getObjectId($userId),
        "read" => false
      ],
      ['$set' => ["read" => true]]
    );
  }
}
