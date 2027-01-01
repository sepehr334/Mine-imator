#include "Generated/Scripts.hpp"

#include "AppHandler.hpp"
#include "Asset/Buffer.hpp"

#include <QCoreApplication>
#include <QFile>
#include <QHostAddress>
#include <QJsonDocument>
#include <QJsonObject>
#include <QPointer>
#include <QQueue>
#include <QRandomGenerator>
#include <QTcpServer>
#include <QTcpSocket>

namespace CppProject
{
	// Small HTTP server that only accepts requests from this computer with the key in Data/api.json.
	// Requests are queued here and executed by api_update in the application loop.
	namespace
	{
		const int API_PORT = 47321;
		const int API_PORT_ATTEMPTS = 10;
		const int API_MAX_HEADER = 16 * 1024;
		const int API_MAX_BODY = 4 * 1024 * 1024;

		struct ApiRequest
		{
			QPointer<QTcpSocket> socket;
			QByteArray body;
		};

		QTcpServer* apiServer = nullptr;
		QQueue<ApiRequest> apiQueue;
		QPointer<QTcpSocket> apiCurrent;
		QHash<QTcpSocket*, QByteArray> apiIncoming;
		QByteArray apiKey;

		void ApiSend(QTcpSocket* socket, int status, const QByteArray& json)
		{
			if (!socket || socket->state() != QAbstractSocket::ConnectedState)
				return;

			QByteArray head = "HTTP/1.1 " + QByteArray::number(status) + (status == 200 ? " OK" : " Error") + "\r\n";
			head += "Content-Type: application/json\r\n";
			head += "Content-Length: " + QByteArray::number(json.size()) + "\r\n";
			head += "Connection: close\r\n\r\n";
			socket->write(head + json);
			socket->disconnectFromHost();
		}

		void ApiSendError(QTcpSocket* socket, int status, const QString& text, const QString& busy = "")
		{
			QJsonObject obj;
			obj["ok"] = false;
			obj["error"] = text;
			if (!busy.isEmpty())
				obj["busy"] = busy;

			ApiSend(socket, status, QJsonDocument(obj).toJson(QJsonDocument::Compact));
		}

		// Compare without revealing the matching length through timing
		bool ApiKeyMatches(const QByteArray& key)
		{
			if (apiKey.isEmpty() || key.size() != apiKey.size())
				return false;

			int diff = 0;
			for (int i = 0; i < key.size(); i++)
				diff |= key[i] ^ apiKey[i];

			return diff == 0;
		}

		void ApiRead(QTcpSocket* socket)
		{
			if (!apiIncoming.contains(socket))
			{
				socket->readAll();
				return;
			}

			QByteArray& data = apiIncoming[socket];
			data += socket->readAll();

			const int headEnd = data.indexOf("\r\n\r\n");
			if (headEnd < 0)
			{
				if (data.size() > API_MAX_HEADER)
				{
					apiIncoming.remove(socket);
					ApiSendError(socket, 431, "The request header is too large");
				}
				return;
			}

			// Parse the header
			const QList<QByteArray> lines = data.left(headEnd).split('\n');
			QHash<QByteArray, QByteArray> headers;
			for (int i = 1; i < lines.size(); i++)
			{
				const int colon = lines[i].indexOf(':');
				if (colon > 0)
					headers[lines[i].left(colon).trimmed().toLower()] = lines[i].mid(colon + 1).trimmed();
			}

			bool sizeValid = false;
			const int bodySize = headers.value("content-length", "0").toInt(&sizeValid);
			const QByteArray port = QByteArray::number(apiServer->serverPort());
			const QByteArray host = headers.value("host");
			const QByteArray auth = headers.value("authorization");

			int status = 0;
			QString error;
			if (host != "127.0.0.1:" + port && host != "localhost:" + port)
			{
				status = 403;
				error = "Invalid host";
			}
			else if (headers.contains("origin")) // Web pages are never allowed
			{
				status = 403;
				error = "Requests from web pages are not allowed";
			}
			else if (!auth.startsWith("Bearer ") || !ApiKeyMatches(auth.mid(7)))
			{
				status = 401;
				error = "Invalid key";
			}
			else if (!lines[0].startsWith("POST /api "))
			{
				status = 404;
				error = "Use POST /api";
			}
			else if (!sizeValid || bodySize <= 0 || bodySize > API_MAX_BODY || headers.contains("transfer-encoding"))
			{
				status = 413;
				error = "Invalid request size";
			}

			if (status)
			{
				apiIncoming.remove(socket);
				ApiSendError(socket, status, error);
				return;
			}

			if (data.size() < headEnd + 4 + bodySize)
				return;

			const QByteArray body = data.mid(headEnd + 4, bodySize);
			apiIncoming.remove(socket);

			// The application loop is stopped while a dialog is open
			if (App->blocked)
			{
				ApiSendError(socket, 200, "Mine-imator is showing a dialog that must be closed by the user", "dialog");
				return;
			}

			apiQueue.enqueue({ socket, body });
		}

		void ApiConnect()
		{
			while (QTcpSocket* socket = apiServer->nextPendingConnection())
			{
				apiIncoming[socket] = QByteArray();
				QObject::connect(socket, &QTcpSocket::readyRead, [socket]() { ApiRead(socket); });
				QObject::connect(socket, &QTcpSocket::disconnected, [socket]()
				{
					apiIncoming.remove(socket);
					socket->deleteLater();
				});
			}
		}
	}

	BoolType api_server_start()
	{
		if (apiServer || App->headless)
			return false;

		// Keep the same key between sessions
		const QString filename = user_directory_get() + "api.json";
		QFile file(filename);
		if (file.open(QIODevice::ReadOnly))
		{
			apiKey = QJsonDocument::fromJson(file.readAll()).object()["key"].toString().toLatin1();
			file.close();
		}

		if (apiKey.size() != 64)
		{
			quint32 random[8];
			QRandomGenerator::system()->fillRange(random);
			apiKey = QByteArray((const char*)random, sizeof(random)).toHex();
		}

		apiServer = new QTcpServer(qApp);
		for (int i = 0; i < API_PORT_ATTEMPTS && !apiServer->isListening(); i++)
			apiServer->listen(QHostAddress::LocalHost, API_PORT + i);

		if (!apiServer->isListening())
		{
			WARNING("Could not start the API: " + apiServer->errorString());
			delete apiServer;
			apiServer = nullptr;
			return false;
		}

		QObject::connect(apiServer, &QTcpServer::newConnection, []() { ApiConnect(); });

		QJsonObject info;
		info["port"] = apiServer->serverPort();
		info["key"] = QString(apiKey);
		if (!file.open(QIODevice::WriteOnly | QIODevice::Truncate))
		{
			WARNING("Could not write " + filename);
			delete apiServer;
			apiServer = nullptr;
			return false;
		}

		file.write(QJsonDocument(info).toJson());
		file.close();

		DEBUG("API listening on 127.0.0.1:" + QString::number(apiServer->serverPort()));
		return true;
	}

	StringType api_request_next()
	{
		// Skip requests whose sender stopped waiting
		while (!apiQueue.isEmpty())
		{
			ApiRequest request = apiQueue.dequeue();
			if (!request.socket || request.socket->state() != QAbstractSocket::ConnectedState)
				continue;

			apiCurrent = request.socket;
			const QString body = QString::fromUtf8(request.body).trimmed();
			return body.isEmpty() ? QString("{}") : body;
		}

		return "";
	}

	void api_response_send(IntType bufferId)
	{
		Buffer* buffer = FindBuffer(bufferId);
		if (!buffer || !apiCurrent)
			return;

		const QByteArray text((const char*)buffer->data.Data(), (int)buffer->pos);
		const QJsonDocument doc = QJsonDocument::fromJson(text);

		if (doc.isObject())
			ApiSend(apiCurrent, 200, doc.toJson(QJsonDocument::Compact));
		else
			ApiSendError(apiCurrent, 500, "Mine-imator could not write the answer");

		apiCurrent = nullptr;
	}
}
