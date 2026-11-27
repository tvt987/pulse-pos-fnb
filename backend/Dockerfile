# syntax=docker/dockerfile:1.7
# Multi-stage production build for PulsePos.Api (.NET 10 Clean Architecture)

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY PulsePos.sln ./
COPY src/PulsePos.Domain/PulsePos.Domain.csproj src/PulsePos.Domain/
COPY src/PulsePos.Api/PulsePos.Api.csproj src/PulsePos.Api/
COPY tests/PulsePos.Api.Tests/PulsePos.Api.Tests.csproj tests/PulsePos.Api.Tests/

RUN dotnet restore PulsePos.sln

COPY src ./src
COPY tests ./tests

RUN dotnet test PulsePos.sln --configuration Release --no-restore
RUN dotnet publish src/PulsePos.Api/PulsePos.Api.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production

COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080

HEALTHCHECK --interval=20s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "PulsePos.Api.dll"]
