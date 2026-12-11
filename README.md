## 1. Funciones

- Crear cuenta
- Iniciar sesión
- Cerrar sesión
- Crear proyecto
- Borrar proyecto
- Crear tarea (con o sin checklist)
- Borrar tarea
- Mover tarea
- Completar tarea
- Compartir tareas
- Recibir notificaciónes

## 2. Tecnologías usadas

| Parte              | Tecnología                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Backend            | PHP 8.2 (sin framework), una clase por tema en `src/`.                                                      |
| Base de datos      | MongoDB (Atlas) con la librería `mongodb/mongodb`.                                                          |
| Frontend           | HTML + JavaScript con módulos ES (diferentes archivos que se importan en vez de un solo archivo de script). |
| Estilos            | Bootstrap 6 alpha e iconos de Bootstrap Icons (por CDN).                                                    |
| Arrastrar y soltar | SortableJS (por CDN).                                                                                       |
| Despliegue         | Docker y Docker Compose.                                                                                    |

## 3. Arquitectura

El proyecto sigue tres capas sencillas:

1.  Páginas y JS (`public/*.html, public/js/`): pintan la interfaz y llaman a la API con `fetch`.
2.  Endpoints (`public/api/*.php`): reciben la petición, comprueban el método y la sesión, llaman a un servicio y responden JSON.
3.  Servicios (`src/`): contienen las reglas (permisos, validaciones) y hablan con MongoDB a través de `Database`.
    Todos los endpoints responden con JSON. Si hay error devuelven { "success": false, "message": "..." } con un código HTTP.

## 4. Clases del backend (PHP)

| Clase                  | Para que sirve                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Database`             | Conecta con MongoDB (un único cliente reutilizado), devuelve colecciones y convierte ids de texto a `ObjectId`. |
| `Http`                 | Método `json()` que escribe la respuesta JSON con su código HTTP y corta la ejecución.                          |
| `AuthService`          | Registro, login, logout y lectura del usuario guardado en la sesión de PHP.                                     |
| `ProjectService`       | Listar, leer, crear y eliminar proyectos.                                                                       |
| `TaskService`          | Listar, crear, mover, completar, compartir y eliminar tareas.                                                   |
| `NotificationsService` | Listar las últimas 20 notificaciones y marcarlas todas como leídas.                                             |

Todos los servicios usan Database. Los endpoints usan AuthService para saber quién hace la petición y Http para responder.

## 5. Clases frontend (JS)

| Clase/Módulo                              | Archivo            | Para que sirve                                                                                               |
| ----------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------ |
| `SessionManager`                          | `session.js`       | Login, registro, logout y comprobación de sesión. Exporta `onSessionChange` para avisar a los demás scripts. |
| `NotificationManager`                     | `notifications.js` | Pide las notificaciones cada 10 segundos mientras hay sesión, pinta la lista y el contador.                  |
| `ProjectManager`                          | `projects.js`      | Lista de proyectos, crear y eliminar.                                                                        |
| `TaskBoard`                               | `tasks.js`         | Tablero de 4 listas, tareas, checklist, compartir y arrastrar con SortableJS.                                |
| funciones `select`, `selectAll`, `create` | `reusable.js`      | Atajos para `querySelector` y `createElement`.                                                               |

Los tres managers se enteran de si hay sesión con onSessionChange y solo cargan sus datos cuando el usuario ha iniciado sesión.

## 6. APIs

| Endpoint                | Método | Datos que recibe                                   | Devuelve                                             |
| ----------------------- | ------ | -------------------------------------------------- | ---------------------------------------------------- |
| `signup.php`            | POST   | `username`, `password`                             | Mensaje de cuenta creada                             |
| `login.php`             | POST   | `username`, `password`                             | `username`, `admin`                                  |
| `logout.php`            | POST   | ninguno                                            | `success`                                            |
| `session.php`           | GET    | ninguno                                            | `authenticated`, `username`, `admin`                 |
| `getProjects.php`       | GET    | ninguno                                            | Lista de proyectos del usuario                       |
| `getProject.php`        | GET    | `projectId`                                        | Datos del proyecto                                   |
| `newProject.php`        | POST   | `projectName`                                      | `projectId`                                          |
| `deleteProject.php`     | POST   | `projectId`                                        | `success`                                            |
| `getTasks.php`          | GET    | `projectId`                                        | Lista de tareas con checklist y usuarios compartidos |
| `newTask.php`           | POST   | `projectId`, `title`, `description`, `checklist[]` | `taskId`                                             |
| `moveTask.php`          | POST   | `taskId`, `status` (0 a 3)                         | `success`                                            |
| `completeTask.php`      | POST   | `taskId`, `done`, `checklistIndex` (opcional)      | `success`                                            |
| `shareTask.php`         | POST   | `taskId`, `username`                               | Mensaje de tarea compartida                          |
| `deleteTask.php`        | POST   | `taskId`                                           | `success`                                            |
| `getNotifications.php`  | GET    | ninguno                                            | Últimas 20 notificaciones                            |
| `readNotifications.php` | POST   | ninguno                                            | `success`                                            |

### Códigos de error habituales

- `400`: faltan datos o son inválidos.
- `401`: no hay sesión o las credenciales son incorrectas.
- `403`: el usuario no tiene permiso (por ejemplo, no es el propietario).
- `404`: proyecto, tarea o usuario no encontrado.
- `405`: método HTTP no permitido.
- `409`: nombre de usuario en uso o tarea ya compartida.
- `500`: error interno.

## 7. Base de datos (MongoDB Atlas)

Todos tienen un ObjectId llamado `_id` que los identifica

**users**

- `username` (String)
- `password` (String hasheado)
- `admin` (Boolean)

**projects**

- `ownerId` (ObjectId)
- `name` (String)
- `members` (Array de ObjectId)
- `updatedAt` (Date)

**tasks**

- `projectId` (ObjectId)
- `title` (String)
- `description` (String)
- `status` (Int; 0, 1, 2, o 3)
- `done` (Boolean)
- `assignedTo` (Array de ObjectId)
- `checklist` (Array de `{text, done}`)

**notifications**

- `userId` (ObjectId)
- `projectId` (ObjectId)
- `taskId` (ObjectId)
- `text` (String)
- `read` (Boolean)
- `createdAt` (Date)

Relaciones: un proyecto tiene muchas tareas; una tarea puede estar compartida con varios usuarios; un usuario puede tener muchas notificaciones. Al borrar una tarea se borran sus notificaciones, y al borrar un proyecto se borran sus tareas y notificaciones.

## 8. Permisos

| Acción                            | Propietario | Con tarea compartida        |
| --------------------------------- | ----------- | --------------------------- |
| Ver proyecto                      | Si          | Si                          |
| Ver tareas                        | Todas       | Solo las compartidas con él |
| Crear tareas                      | Si          | No                          |
| Mover tareas entre listas         | Si          | No                          |
| Marcar la tarea como completada   | Si          | No                          |
| Marcar sub-tareas de la checklist | Si          | Si                          |
| Compartir tareas                  | Si          | No                          |
| Eliminar tareas                   | Si          | No                          |
| Eliminar el proyecto              | Si          | No                          |

## 9. Problemas que surgieron en el desarrollo

1. **Crear direcciones dinámicas para los proyectos**
   - **Problema:** todos los proyectos usaban la misma página (`project.html`) y había que saber cuál mostrar.
   - **Solución:** el id del proyecto se pasa en la URL (`project.html?id=...`) y `tasks.js` lo lee con `URLSearchParams`. Con ese id se piden al servidor el proyecto y sus tareas.

2. **Mostrar los nombres de los usuarios con quienes se comparte una tarea**
   - **Problema:** la tarea solo guarda los `_id` de los usuarios en `assignedTo`, pero en pantalla hace falta su nombre.
   - **Solución:** se usa `aggregate` con `$lookup` sobre la colección `users` para traer el nombre de cada `_id`, y `$project` para devolver solo los campos necesarios.

3. **Mover tareas entre listas**
   - **Problema:** había que poder arrastrar una tarea de una lista a otra y que el cambio quedara guardado.
   - **Solución:** se usa SortableJS con `group: "shared"` para que las 4 listas se comuniquen. Al soltar, `onEnd` envía el `status` de la lista destino (el `data-status` del `ul`) a `moveTask.php`, y después se vuelve a cargar el tablero.

4. **Identificar cada tarea de forma inequívoca en la web**
   - **Problema:** al arrastrar, completar o borrar, el JavaScript necesitaba saber a qué tarea de la base de datos correspondía cada elemento del HTML.
   - **Solución:** cada `li` guarda el id de su tarea en `dataset.taskId`, y de ahí se lee al mover o borrar.

5. **Esperar a que se sepa si hay sesión antes de cargar datos**
   - **Problema:** `projects.js`, `tasks.js` y `notifications.js` se cargaban a la vez que `session.js` y pedían datos antes de saber si el usuario había iniciado sesión.
   - **Solución:** `session.js` exporta `onSessionChange(callback)`. Los demás scripts se registran ahí y solo cargan sus datos cuando la sesión está confirmada. Si ya estaba comprobada, el aviso llega al momento.

6. **Arrastrar tareas sin romper los checkboxes y botones**
   - **Problema:** al pulsar un checkbox, una etiqueta o un botón dentro de una tarea, SortableJS lo interpretaba como el inicio de un arrastre y no respondían bien.
   - **Solución:** se configura `filter: ".check, .switch, label, button"` junto con `preventOnFilter: false`, para que esos elementos no inicien el arrastre y sigan funcionando con normalidad.

7. **Que el usuario con quien se comparte una tarea pueda entrar al proyecto**
   - **Problema:** al compartir una tarea, el otro usuario no podía abrir el proyecto porque no era miembro, y recibía "sin acceso".
   - **Solución:** al compartir, además de añadir al usuario a `assignedTo` de la tarea, se le añade a `members` del proyecto con `$addToSet`, que evita duplicados.

8. **Marcar un elemento concreto de la checklist**
   - **Problema:** la checklist es un array dentro de la tarea y hacía falta actualizar solo uno de sus elementos.
   - **Solución:** cada checkbox envía su posición (`checklistIndex`) y el servidor actualiza el campo `checklist.N.done` con `$set`, sin tocar el resto de la tarea.
