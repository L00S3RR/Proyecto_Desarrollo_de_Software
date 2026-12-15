# Demo TUPA en AWS EC2

La demo usa el catálogo ficticio, una base MySQL 8.4 propia y acceso desde tu laptop por un túnel SSH. Nginx escucha en `127.0.0.1:9080`, Spring Boot en `127.0.0.1:8080` y MySQL en `127.0.0.1:3306`. Los adjuntos quedan en `/var/lib/tupa/adjuntos`, fuera de la raíz web. Una publicación para usuarios requiere HTTPS, cuentas autorizadas y validación del catálogo oficial.

## 1. Copiar la versión compilada

En PowerShell, desde el proyecto, usa el alias SSH si ya lo tienes configurado. Con una llave `.pem`, sustituye la ruta y el destino por los de tu conexión actual.

```powershell
scp -i "C:\ruta\ec2.pem" ".local\despliegue\tupa-ec2.tar.gz" ".local\despliegue\tupa-ec2.tar.gz.sha256" usuario@HOST:~/
```

En la terminal SSH, revisa el sistema y los puertos antes de instalar. La instancia del proyecto usa Ubuntu 26.04 LTS con `systemd`. Sus repositorios ofrecen Java 21, MySQL 8.4 y Nginx. En otras versiones, comprueba primero el candidato de MySQL con `apt-cache policy mysql-server`. [Guía del repositorio APT de MySQL](https://dev.mysql.com/doc/mysql-apt-repo-quick-guide/en/)

```bash
cat /etc/os-release
uname -m
free -h
df -h /
sudo ss -ltnp
(cd ~ && sha256sum -c tupa-ec2.tar.gz.sha256)
sudo apt install openjdk-21-jre-headless mysql-server nginx
java -version
mysql --version
```

En la instancia del proyecto, con 908 MiB de RAM, se habilitó 1 GiB de intercambio en `/swapfile-tupa`. El servicio limita el heap de Java a 256 MiB.

## 2. Preparar el servicio y la base de la demo

El siguiente procedimiento corresponde a una primera instalación de TUPA. Si ya existe `/etc/tupa/tupa.env` o la base `tupa_demo`, conserva sus credenciales y verifica la instalación previa antes de continuar. MySQL debe aceptar una conexión administrativa local con `sudo mysql`. Si configuraste una clave para el administrador de MySQL, usa `mysql -u root -p` en el comando de creación y escríbela cuando MySQL la solicite.

```bash
release_dir=$(mktemp -d)
tar -xzf ~/tupa-ec2.tar.gz -C "$release_dir"
cd "$release_dir"

getent passwd tupa >/dev/null || sudo useradd --system --user-group --home-dir /var/lib/tupa --shell /usr/sbin/nologin tupa
sudo install -d -m 0755 /opt/tupa /var/www/tupa
sudo install -d -m 0700 /etc/tupa
sudo install -m 0644 tupa.jar /opt/tupa/tupa.jar
sudo cp -R public/. /var/www/tupa/
sudo install -m 0644 tupa.service /etc/systemd/system/tupa.service
sudo install -m 0644 tupa-demo.nginx.conf /etc/nginx/sites-available/tupa-demo
sudo ln -sfn /etc/nginx/sites-available/tupa-demo /etc/nginx/sites-enabled/tupa-demo
```

Si Nginx se instaló exclusivamente para esta demo, quita su sitio predeterminado con `sudo unlink /etc/nginx/sites-enabled/default` si el enlace existe. Si el servidor ya tiene otros sitios, deja su configuración activa.

Genera las claves dentro de la sesión SSH. Si MySQL devuelve un error, corrígelo antes de crear el archivo de entorno.

```bash
db_password=$(openssl rand -hex 24)
sudo mysql <<SQL
CREATE DATABASE tupa_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'tupa_demo_app'@'127.0.0.1' IDENTIFIED BY '${db_password}';
GRANT ALL PRIVILEGES ON tupa_demo.* TO 'tupa_demo_app'@'127.0.0.1';
SQL
```

```bash
sudo install -m 0600 /dev/null /etc/tupa/tupa.env
sudo tee /etc/tupa/tupa.env >/dev/null <<ENV
SPRING_PROFILES_ACTIVE=dev
TUPA_DB_URL=jdbc:mysql://127.0.0.1:3306/tupa_demo
TUPA_DB_USER=tupa_demo_app
TUPA_DB_PASSWORD=${db_password}
TUPA_HOST=127.0.0.1
TUPA_ADJUNTOS_DIR=/var/lib/tupa/adjuntos
TUPA_COOKIE_SECURE=false
TUPA_DEMO_PASSWORD=$(openssl rand -hex 18)
TUPA_MESA_DEMO_PASSWORD=$(openssl rand -hex 18)
TUPA_OFICINA_DEMO_PASSWORD=$(openssl rand -hex 18)
TUPA_ADMIN_DEMO_PASSWORD=$(openssl rand -hex 18)
ENV
unset db_password

sudo nginx -t && sudo systemctl reload nginx
sudo systemctl daemon-reload
sudo systemctl enable --now tupa
```

## 3. Comprobar el despliegue

En EC2, cuando Spring Boot termine de arrancar, verifica el servicio, la página y los datos del catálogo. Si falla, revisa `sudo journalctl -u tupa -n 80 --no-pager`.

```bash
systemctl is-active tupa mysql nginx
curl -fsS -o /dev/null -w 'Frontend HTTP %{http_code}\n' http://127.0.0.1:9080/
curl -fsS http://127.0.0.1:9080/api/procedimientos
```

Desde otra ventana de PowerShell, mantén abierto este túnel y visita [la demo](http://127.0.0.1:9080/). El túnel usa la conexión SSH existente y los puertos de la aplicación permanecen locales a la EC2. [Conexión SSH a EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connect-linux-inst-ssh.html)

```powershell
ssh -i "C:\ruta\ec2.pem" -o ExitOnForwardFailure=yes -N -L 127.0.0.1:9080:127.0.0.1:9080 usuario@HOST
```

Para probar el acceso, consulta `TUPA_DEMO_PASSWORD` en `/etc/tupa/tupa.env` desde tu terminal SSH y úsala con `solicitante1@example.test`. Prueba la ficha pública, el inicio de sesión y la presentación de un trámite con un PDF ficticio.
