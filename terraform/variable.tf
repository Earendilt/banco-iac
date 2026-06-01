variable "replicas" {
  description = "Número de instancias del banco"
  type        = number
  default     = 1
}

variable "app_port_start" {
  description = "Puerto inicial para las instancias"
  type        = number
  default     = 3001
}
