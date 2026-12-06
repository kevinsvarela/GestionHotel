<?php
declare(strict_types=1);

namespace App\Services;

use PHPMailer\PHPMailer\Exception as CorreoException;
use PHPMailer\PHPMailer\PHPMailer;

#Envía correos por SMTP con PHPMailer. Los datos de la cuenta salen del .env (MAIL_*)
final class CorreoService {
    public function __construct(private object $config) {}

    public function configurado(): bool {
        return $this->config->host !== '' && $this->config->from !== '';
    }

    #$adjuntos es [nombre del archivo => contenido del PDF]
    #Devuelve true si el correo salió. Un fallo se anota en el log pero nunca se lanza,
    #para que un problema con el correo no impida crear una reserva
    public function enviar(string $para, string $nombre, string $asunto, string $html, string $texto, array $adjuntos = []): bool {
        if (!$this->configurado() || !filter_var($para, FILTER_VALIDATE_EMAIL)) {
            return false;
        }

        try {
            $mail = new PHPMailer(true);
            $mail->isSMTP();
            $mail->Host = $this->config->host;
            $mail->Port = $this->config->port;
            $mail->Timeout = 8;
            $mail->CharSet = PHPMailer::CHARSET_UTF8;
            if ($this->config->secure !== '') {
                $mail->SMTPSecure = $this->config->secure;
            }
            if ($this->config->user !== '') {
                $mail->SMTPAuth = true;
                $mail->Username = $this->config->user;
                $mail->Password = $this->config->pass;
            }

            $mail->setFrom($this->config->from, $this->config->fromName);
            $mail->addAddress($para, $nombre);
            $mail->Subject = $asunto;
            $mail->isHTML(true);
            $mail->Body = $html;
            $mail->AltBody = $texto;
            foreach ($adjuntos as $archivo => $contenido) {
                $mail->addStringAttachment($contenido, $archivo, PHPMailer::ENCODING_BASE64, 'application/pdf');
            }
            $mail->send();
            return true;
        } catch (CorreoException $e) {
            error_log('No se pudo enviar el correo de reserva: ' . $e->getMessage());
            return false;
        }
    }
}
