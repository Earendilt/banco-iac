output "instancias" {
  value = [for c in docker_container.banco : c.name]
}

output "url_balanceador" {
  value = "http://localhost:8080"
}

output "urls_directas" {
  value = [for i in range(var.replicas) : "http://localhost:${var.app_port_start + i}"]
}
