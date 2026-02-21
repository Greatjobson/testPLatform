package server

import (
    "context"
    "log"
    "net/http"
    "sort"
    "strings"
    "time"

    "github.com/gin-gonic/gin"

    "testPlatform/internal/store"
)

type AssetPaths struct {
    TemplatesGlob string
    StaticDir     string
}

func NewRouter(store *store.MongoStore, assets AssetPaths) *gin.Engine {
    router := gin.Default()
    router.LoadHTMLGlob(assets.TemplatesGlob)
    router.Static("/static", assets.StaticDir)

    router.GET("/", func(c *gin.Context) {
        ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
        defer cancel()

        categories, err := store.FetchCategories(ctx)
        if err != nil {
            log.Printf("failed to load categories: %v", err)
        }

        if len(categories) == 0 {
            categories = []string{"COA"}
        } else {
            sort.Strings(categories)
        }

        c.HTML(http.StatusOK, "home.html", gin.H{"Categories": categories})
    })

    router.GET("/category/:category", func(c *gin.Context) {
        category := strings.TrimSpace(c.Param("category"))
        if category == "" {
            c.String(http.StatusBadRequest, "Category is required")
            return
        }
        c.HTML(http.StatusOK, "test.html", gin.H{"Category": category})
    })

    router.GET("/api/questions/:category", func(c *gin.Context) {
        category := strings.TrimSpace(c.Param("category"))
        if category == "" {
            c.JSON(http.StatusBadRequest, gin.H{"error": "category is required"})
            return
        }

        ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
        defer cancel()

        questions, err := store.FetchQuestionsByCategory(ctx, category)
        if err != nil {
            c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load questions"})
            return
        }

        c.JSON(http.StatusOK, gin.H{"questions": questions})
    })

    return router
}
