terraform {
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

provider "docker" {}

resource "docker_image" "banco" {
  name         = "banco-app:latest"
  keep_locally = true
}

resource "docker_network" "banco_net" {
  name = "banco-network"
}

resource "docker_container" "banco" {
  count = var.replicas
  name  = "banco-server-${count.index + 1}"
  image = docker_image.banco.image_id

  networks_advanced {
    name = docker_network.banco_net.name
  }

  ports {
    internal = 3000
    external = var.app_port_start + count.index
  }

  restart = "unless-stopped"
}

resource "docker_container" "nginx" {
  name  = "banco-loadbalancer"
  image = "nginx:alpine"

  networks_advanced {
    name = docker_network.banco_net.name
  }

  ports {
    internal = 80
    external = 8080
  }

  volumes {
    host_path      = abspath("${path.module}/nginx.conf")
    container_path = "/etc/nginx/nginx.conf"
  }

  depends_on = [docker_container.banco]
}