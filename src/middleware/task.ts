import type { Request, Response, NextFunction } from 'express'
import { ITask } from '../models/Task'
import Task from '../models/Task'

declare global {
    namespace Express {
        interface Request {
            task: ITask
        }
    }
}

export async function TaskExists(req: Request, res: Response, next: NextFunction) {
    try {
        const { taskId } = req.params
        const task = await Task.findById(taskId)
        if(!task){
            const error = new Error("Task doesn't exists")
            return res.status(404).json({error: error.message})
        }
        req.task = task
        next()
    } catch (error) {
        res.status(500).json({error: 'An error has ocurred'})
    }
}

export async function taskBelongsToProject(req: Request, res: Response, next: NextFunction) {
    if(req.task.project.toString() !== req.project._id.toString()){ // Validar que pertenezca al proyecto
        const error = new Error('Invalid action')
        return res.status(400).json({error: error.message})
    }
    next()
}

export async function hasAuthorization(req: Request, res: Response, next: NextFunction) {
    if(req.user._id.toString() !== req.project.manager.toString()){ // Validar que pertenezca al proyecto
        const error = new Error('Invalid action')
        return res.status(400).json({error: error.message})
    }
    next()
}