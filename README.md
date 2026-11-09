# 🛒 BodegaCloud

<div align="center">

### Sistema de Gestión de Ventas e Inventario

Una plataforma web diseñada para modernizar la administración de bodegas, simplificar las ventas y mejorar el control de inventario.

<br>

![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

<br>

**Proyecto en desarrollo** · **Full Stack** · **Cloud Computing**

</div>

---

## 📖 Descripción

**BodegaCloud** es un sistema web orientado a la gestión de pequeñas y medianas bodegas. Su objetivo es centralizar las operaciones comerciales en una plataforma moderna, intuitiva y accesible.

Permite desarrollar procesos relacionados con productos, inventario, ventas y administración de usuarios, utilizando una arquitectura modular que facilita su mantenimiento y evolución.

## ✨ Funcionalidades

| Módulo | Funcionalidad | Estado |
|:---|:---|:---|
| 🔐 Autenticación | Inicio de sesión y control de acceso | API implementada |
| 📦 Productos | Registro, consulta y actualización | API implementada |
| 🏷️ Categorías | Organización de productos | API implementada |
| 📊 Dashboard | Panel de información general | Interfaz inicial |
| 🛒 Ventas | Punto de venta y transacciones | En desarrollo |
| 📋 Inventario | Control de stock y movimientos | En desarrollo |
| 🧾 Tickets | Generación de comprobantes internos | Pendiente |
| 📈 Reportes | Indicadores y estadísticas | Pendiente |

---

## 🛠️ Tecnologías

El sistema está construido utilizando las siguientes herramientas:

| Componente | Tecnologías |
|:---|:---|
| **Frontend** | React, Vite, JavaScript, Tailwind CSS |
| **Backend** | Node.js, Express |
| **Base de datos** | PostgreSQL |
| **Autenticación** | JWT, bcrypt |
| **API Testing** | Bruno |
| **Contenedores** | Docker, Docker Compose |
| **Versionamiento** | Git, GitHub |
| **Cloud (planificado)** | AWS |

---

## 🏗️ Arquitectura

El proyecto utiliza una arquitectura cliente-servidor, con separación entre la interfaz, la lógica de negocio y la persistencia de datos.

```text
    ┌──────────────────────────┐
    │       FRONTEND           │
    │      React + Vite        │
    └────────────┬─────────────┘
                 │
                 ▼
    ┌──────────────────────────┐
    │        BACKEND           │
    │     Node.js + Express    │
    └────────────┬─────────────┘
                 │
                 ▼
    ┌──────────────────────────┐
    │       DATABASE           │
    │       PostgreSQL         │
    └──────────────────────────┘
```

---

## 🐳 Docker

BodegaCloud cuenta con archivos de configuración para preparar su ejecución mediante contenedores, facilitando la portabilidad entre entornos.

**Servicios previstos:**

- **Frontend:** interfaz web desarrollada con React.
- **Backend:** API REST implementada con Express.
- **Database:** almacenamiento de datos con PostgreSQL.

### Ejecutar con Docker Compose

Desde la raíz del proyecto:

```bash
docker compose -f infraestructura/docker/compose.yaml up -d --build
```

Consultar el estado de los servicios:

```bash
docker compose -f infraestructura/docker/compose.yaml ps
```

Detener los contenedores:

```bash
docker compose -f infraestructura/docker/compose.yaml down
```

> **Nota:** La configuración Docker se encuentra pendiente de validación integral. Es necesario configurar las variables de entorno y verificar los servicios definidos en `compose.yaml` antes de ejecutar el despliegue.

---

## 📁 Estructura del proyecto

```text
BodegaCloud/
│
├── frontend/             # Interfaz React
├── backend/              # API REST y Bruno
├── database/             # Scripts y migraciones SQL
├── infraestructura/      # Docker y AWS
├── docs/                 # Documentación
├── tests/                # Pruebas
│
└── README.md
```

---

## 💻 Instalación local

### 1. Clonar el repositorio

```bash
git clone https://github.com/CorinaNicole/BodegaCloud.git
cd BodegaCloud
```

### 2. Configurar el backend

```bash
cd backend
npm install
```

Crear el archivo `backend/.env` con las variables correspondientes:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=nombre_base_datos
DB_USER=usuario_postgresql
DB_PASSWORD=contraseña_local
JWT_SECRET=clave_secreta_segura
```

Preparar la base de datos PostgreSQL aplicando las migraciones SQL del proyecto.

Iniciar la API:

```bash
node --env-file=.env src/server.js
```

**Verificación:** `http://127.0.0.1:3000/api/health`

### 3. Ejecutar el frontend

En otra terminal, desde la carpeta `frontend`:

```bash
npm install
npm run dev
```

Abrir la dirección local indicada por Vite.

---

## 🔐 Seguridad

La aplicación incorpora autenticación mediante JWT, contraseñas protegidas con bcrypt y control de permisos según roles.

Las credenciales y configuraciones sensibles deben almacenarse mediante variables de entorno y nunca publicarse en el repositorio.

---

## 🌿 Desarrollo colaborativo

El proyecto utiliza Git y GitHub para organizar los cambios realizados por el equipo.

| Rama | Propósito |
|:---|:---|
| `main` | Versión principal del proyecto |
| `corina` | Desarrollo individual |
| Ramas de colaboradores | Implementación de tareas asignadas |

Los cambios se integrarán a la rama principal mediante **Pull Requests**, después de su revisión.

---

## 🚀 Próximas mejoras

- Completar la integración entre frontend y backend.
- Implementar las funcionalidades de ventas e inventario.
- Integrar lectores de códigos de barras y tickets.
- Desarrollar reportes comerciales.
- Validar los contenedores Docker.
- Preparar el despliegue en AWS.

---

<div align="center">

### BodegaCloud ☁️

**Gestión inteligente para tu negocio.**

Desarrollado con React, Node.js, PostgreSQL y Docker.

<br>

[Repositorio GitHub](https://github.com/CorinaNicole/BodegaCloud)

</div>
