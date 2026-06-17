exports.generateHTML = async (data) => {

	return template = `
		<!DOCTYPE html>
		<html lang="es">
		<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>Recupera tu contraseña</title>
		<style>
			body {
			font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
			background-color: #ffffff;
			color: #333333;
			margin: 0;
			padding: 0;
			font-size: 14px;
			line-height: 1.4;
			}
			table {
			background-color: #ffffff !important;
			}
			.container {
			padding: 24px 16px;
			max-width: 520px;
			margin: 0 auto;
			text-align: center;
			background-color: #ffffff;
			}
			.icon {
			width: 90px;
			margin-bottom: 12px;
			}
			h2 {
			font-size: 18px;
			margin: 8px 0;
			}
			p {
			margin: 6px 0;
			}
			.code-box {
			background-color: #C7FF45;
			padding: 12px 18px;
			margin: 18px auto;
			font-size: 18px;
			font-weight: 500;
			width: fit-content;
			border-radius: 8px;
			}
			.footer {
			margin-top: 20px;
			font-size: 11px;
			color: #888888;
			}
			.links {
			margin-top: 12px;
			font-size: 12px;
			}
			.links a {
			margin: 0 6px;
			text-decoration: none;
			color: #0088cc;
			}
			.social-icons {
			margin-top: 12px;
			}
			.social-icons img {
			width: 18px;
			margin: 0 5px;
			vertical-align: middle;
			}
		</style>
		</head>
		<body>
		<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff;">
			<tr>
			<td align="center" style="background-color: #ffffff;">
				<div class="container">
				<img src="https://res.cloudinary.com/dujvtodl7/image/upload/v1755622687/Captura_de_pantalla_2025-08-19_a_las_11.58.00_a._m._z9upbf.png" alt="Logo Lunchy" class="icon" />
				<h2>Recuperación de contraseña</h2>
				<p>Hola, hemos recibido una solicitud para restablecer tu contraseña.</p>

				<div class="code-box">
					${data.password}
				</div>

				<p>Utiliza esta contraseña temporal para ingresar a tu cuenta. Te recomendamos cambiarla apenas inicies sesión.</p>

				<p>¿No solicitaste este cambio? Puedes ignorar este mensaje.</p>

				<p class="footer">
					Este es un mensaje automático. No respondas directamente a este correo.
				</p>

				<div class="social-icons">
					<a href="#"><img src="https://cdn-icons-png.flaticon.com/512/174/174857.png" alt="LinkedIn" /></a>
					<a href="#"><img src="https://cdn-icons-png.flaticon.com/512/145/145802.png" alt="Facebook" /></a>
					<a href="#"><img src="https://cdn-icons-png.flaticon.com/512/732/732200.png" alt="Correo" /></a>
					<a href="#"><img src="https://cdn-icons-png.flaticon.com/512/1384/1384060.png" alt="YouTube" /></a>
					<a href="#"><img src="https://cdn-icons-png.flaticon.com/512/174/174855.png" alt="Instagram" /></a>
				</div>

				<div class="links">
					<a href="#">Aviso de privacidad</a> | <a href="#">Términos de uso</a>
				</div>

				<p class="footer">Lunchy © 2025</p>
				</div>
			</td>
			</tr>
		</table>
		</body>
		</html>

	`

} 
