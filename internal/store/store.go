package store

import (
    "context"
    "strings"

    "go.mongodb.org/mongo-driver/bson"
    "go.mongodb.org/mongo-driver/bson/primitive"
    "go.mongodb.org/mongo-driver/mongo"
    "go.mongodb.org/mongo-driver/mongo/options"
)

type Option struct {
    Text      string `bson:"text" json:"text"`
    IsCorrect bool   `bson:"isCorrect" json:"isCorrect"`
}

type Question struct {
    ID          primitive.ObjectID `bson:"_id,omitempty" json:"id"`
    Category    string             `bson:"category" json:"category"`
    Order       int                `bson:"order" json:"order"`
    Text        string             `bson:"text" json:"text"`
    Options     []Option           `bson:"options" json:"options"`
    Explanation string             `bson:"explanation" json:"explanation"`
}

type MongoStore struct {
    client     *mongo.Client
    collection *mongo.Collection
}

func NewMongoStore(ctx context.Context, uri string, dbName string) (*MongoStore, error) {
    client, err := mongo.Connect(ctx, options.Client().ApplyURI(uri))
    if err != nil {
        return nil, err
    }

    return &MongoStore{
        client:     client,
        collection: client.Database(dbName).Collection("questions"),
    }, nil
}

func (s *MongoStore) Close(ctx context.Context) error {
    return s.client.Disconnect(ctx)
}

func (s *MongoStore) FetchQuestionsByCategory(ctx context.Context, category string) ([]Question, error) {
    category = strings.TrimSpace(category)
    filter := bson.M{"category": category}
    findOptions := options.Find().SetSort(bson.D{{Key: "order", Value: 1}})

    cursor, err := s.collection.Find(ctx, filter, findOptions)
    if err != nil {
        return nil, err
    }
    defer cursor.Close(ctx)

    var questions []Question
    if err := cursor.All(ctx, &questions); err != nil {
        return nil, err
    }

    return questions, nil
}

func (s *MongoStore) FetchCategories(ctx context.Context) ([]string, error) {
    values, err := s.collection.Distinct(ctx, "category", bson.D{})
    if err != nil {
        return nil, err
    }

    categories := make([]string, 0, len(values))
    for _, value := range values {
        category, ok := value.(string)
        if !ok {
            continue
        }
        category = strings.TrimSpace(category)
        if category != "" {
            categories = append(categories, category)
        }
    }

    return categories, nil
}
