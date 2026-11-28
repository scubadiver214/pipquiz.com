# syntax=docker/dockerfile:1.7
# Build context: this directory (src/api).
# Railway: set the service Root Directory to /src/api.

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY PipQuiz.sln ./
COPY src/PipQuiz.ServiceDefaults/PipQuiz.ServiceDefaults.csproj src/PipQuiz.ServiceDefaults/
COPY src/PipQuiz.Api/PipQuiz.Api.csproj src/PipQuiz.Api/
RUN dotnet restore src/PipQuiz.Api/PipQuiz.Api.csproj

COPY src/PipQuiz.ServiceDefaults/ src/PipQuiz.ServiceDefaults/
COPY src/PipQuiz.Api/ src/PipQuiz.Api/
RUN dotnet publish src/PipQuiz.Api/PipQuiz.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .

# Railway injects PORT. Prefer ASPNETCORE_URLS from the service variables
# (http://+:$PORT). This default keeps local `docker run -p 8080:8080` working.
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "PipQuiz.Api.dll"]
