package main

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/joho/godotenv"

	"testPlatform/internal/server"
	"testPlatform/internal/store"
)

func main() {
	root := resolveProjectRoot()
	loadEnv(root)

	mongoURI := getEnv("MONGODB_URI", "mongodb://localhost:27017")
	dbName := getEnv("MONGODB_DB", "test_platform")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	mongoStore, err := store.NewMongoStore(ctx, mongoURI, dbName)
	if err != nil {
		log.Fatal(err)
	}
	defer func() {
		if err := mongoStore.Close(context.Background()); err != nil {
			log.Printf("failed to disconnect mongo: %v", err)
		}
	}()

	assets := server.AssetPaths{
		TemplatesGlob: filepath.Join(root, "web", "templates", "*.html"),
		StaticDir:     filepath.Join(root, "web", "static"),
	}

	router := server.NewRouter(mongoStore, assets)

	addr := getEnv("ADDR", ":8080")
	if err := router.Run(addr); err != nil {
		log.Fatal(err)
	}
}

func getEnv(key, fallback string) string {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}
	return value
}

func loadEnv(root string) {
	envPath := filepath.Join(root, ".env")
	if err := godotenv.Load(envPath); err != nil {
		log.Printf("env file not loaded: %v", err)
	}
}

func resolveProjectRoot() string {
	wd, err := os.Getwd()
	if err != nil {
		return "."
	}

	base := filepath.Base(wd)
	if strings.EqualFold(base, "server") {
		parent := filepath.Dir(wd)
		if strings.EqualFold(filepath.Base(parent), "cmd") {
			return filepath.Dir(parent)
		}
	}

	if strings.EqualFold(base, "cmd") {
		return filepath.Dir(wd)
	}

	return wd
}
